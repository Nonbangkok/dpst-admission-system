import { db } from "@/db";
import { auditLogs, loginAttempts } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { getAdminSession } from "./admin-session";
import { pbkdf2, randomBytes, timingSafeEqual, createHash } from "crypto";
import { promisify } from "util";

// Async so hashing (~100ms of CPU) runs on the libuv pool instead of blocking every request
const pbkdf2Async = promisify(pbkdf2);

const PBKDF2_ITERATIONS = 210000; // OWASP-recommended minimum for PBKDF2-HMAC-SHA512
const PBKDF2_KEYLEN = 64;
const LEGACY_ITERATIONS = 10000; // backward-compat for pre-existing "salt:hash" records

/**
 * Gets the client IP address from the request headers.
 *
 * Each proxy appends the address it saw to X-Forwarded-For, so only the last
 * entries are trustworthy; anything before them can be forged by the client.
 * Set TRUSTED_PROXY_HOPS when more than one proxy sits in front of the app.
 */
export async function getClientIp(): Promise<string> {
  try {
    const headerList = await headers();
    const forwardedFor = headerList.get("x-forwarded-for");
    if (forwardedFor) {
      const ips = forwardedFor.split(",").map((ip) => ip.trim());
      const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
      return ips[Math.max(0, ips.length - hops)];
    }
    return headerList.get("x-real-ip") || "127.0.0.1";
  } catch (error) {
    console.error("Error getting client IP:", error);
    return "127.0.0.1";
  }
}

/**
 * Records an audit log for admin operations.
 */
export async function recordAuditLog(
  action: string,
  details: string
): Promise<void> {
  try {
    const session = await getAdminSession();
    const adminUsername = session?.username || "system/anonymous";
    const ipAddress = await getClientIp();

    await db.insert(auditLogs).values({
      adminUsername,
      action,
      details,
      ipAddress,
      createdAt: new Date(),
    });
  } catch (error) {
    console.error("Failed to record audit log:", error);
  }
}

function blockedMessage(blockedUntil: Date): string {
  const waitMinutes = Math.max(1, Math.ceil((blockedUntil.getTime() - Date.now()) / (60 * 1000)));
  return `คุณถูกระงับการเข้าสู่ระบบชั่วคราว กรุณาลองอีกครั้งในอีก ${waitMinutes} นาที`;
}

/**
 * Read-only check: throws a user-friendly Error if the key is currently blocked.
 * Use `consumeLoginAttempt` for anything that verifies a secret.
 */
export async function checkRateLimit(key: string): Promise<void> {
  const record = await db.query.loginAttempts.findFirst({
    where: eq(loginAttempts.ipAddress, key),
  });
  if (record?.blockedUntil && new Date(record.blockedUntil) > new Date()) {
    throw new Error(blockedMessage(new Date(record.blockedUntil)));
  }
}

export type AttemptRule = {
  /** e.g. "admin@<ip>", "admin", "<nationalId>@<ip>", "<nationalId>" */
  key: string;
  /** Attempts allowed within the window; the next one is refused and blocks the key */
  limit: number;
  windowMinutes?: number;
  blockMinutes?: number;
};

/**
 * Counts one attempt against a key in a single atomic upsert and returns the new count.
 * While blocked, the counter is left alone. Concurrent requests are serialized by the
 * row lock, so parallel guesses can't all slip past the limit.
 */
export async function bumpAttemptCounter(rule: AttemptRule): Promise<{ attempts: number; blockedUntil: Date | null }> {
  const windowSec = (rule.windowMinutes ?? 15) * 60;
  const blockSec = (rule.blockMinutes ?? 15) * 60;
  const rows = await db.execute<{ attempts: number; blocked_until: Date | string | null }>(sql`
    INSERT INTO login_attempts AS la (ip_address, attempts, last_attempt_at, blocked_until)
    VALUES (${rule.key}, 1, now(), NULL)
    ON CONFLICT (ip_address) DO UPDATE SET
      attempts = CASE
        WHEN la.blocked_until > now() THEN la.attempts
        WHEN la.last_attempt_at < now() - ${windowSec}::int * interval '1 second' THEN 1
        ELSE la.attempts + 1
      END,
      last_attempt_at = CASE WHEN la.blocked_until > now() THEN la.last_attempt_at ELSE now() END,
      blocked_until = CASE
        WHEN la.blocked_until > now() THEN la.blocked_until
        WHEN la.last_attempt_at >= now() - ${windowSec}::int * interval '1 second'
          AND la.attempts + 1 > ${rule.limit}::int THEN now() + ${blockSec}::int * interval '1 second'
        ELSE NULL
      END
    RETURNING attempts, blocked_until
  `);
  const row = rows[0];
  return {
    attempts: Number(row.attempts),
    blockedUntil: row.blocked_until ? new Date(row.blocked_until) : null,
  };
}

/**
 * Counts this attempt against every rule BEFORE the secret is checked and throws a
 * user-friendly Error if any of them is (now) blocked. Rules are applied in order and
 * stop at the first block. Call `resetFailedAttempts` for a key once the secret is correct.
 * Returns the attempt count of the first rule.
 */
export async function consumeLoginAttempt(rules: AttemptRule[]): Promise<{ attempts: number }> {
  let first = 0;
  for (const [index, rule] of rules.entries()) {
    const { attempts, blockedUntil } = await bumpAttemptCounter(rule);
    if (index === 0) first = attempts;
    if (blockedUntil && blockedUntil > new Date()) {
      throw new Error(blockedMessage(blockedUntil));
    }
  }
  return { attempts: first };
}

/**
 * Clears the counter for a key after the secret was entered correctly.
 */
export async function resetFailedAttempts(key: string): Promise<void> {
  await db
    .update(loginAttempts)
    .set({
      attempts: 0,
      blockedUntil: null,
      lastAttemptAt: new Date(),
    })
    .where(eq(loginAttempts.ipAddress, key));
}

/**
 * Hashes a password using PBKDF2-HMAC-SHA512 with a random salt.
 * Format: `pbkdf2$<iterations>$<saltHex>$<hashHex>`
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await pbkdf2Async(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, "sha512")).toString("hex");
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`;
}

/**
 * Verifies a password against a stored hash using a constant-time comparison.
 * Supports the current `pbkdf2$iter$salt$hash` format and the legacy `salt:hash`
 * format (10k iterations) so pre-existing accounts keep working.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  let iterations: number;
  let salt: string;
  let hash: string;

  if (storedHash.startsWith("pbkdf2$")) {
    const [, iterStr, s, h] = storedHash.split("$");
    iterations = Number.parseInt(iterStr, 10);
    salt = s;
    hash = h;
  } else {
    // Legacy format: "saltHex:hashHex" produced with 10k iterations
    const [s, h] = storedHash.split(":");
    iterations = LEGACY_ITERATIONS;
    salt = s;
    hash = h;
  }

  if (!salt || !hash || !Number.isFinite(iterations) || iterations <= 0) return false;

  const computed = await pbkdf2Async(password, salt, iterations, PBKDF2_KEYLEN, "sha512");
  let stored: Buffer;
  try {
    stored = Buffer.from(hash, "hex");
  } catch {
    return false;
  }
  if (stored.length !== computed.length) return false;
  return timingSafeEqual(stored, computed);
}

/**
 * Returns true if a stored hash uses an outdated format or a lower iteration
 * count than the current policy, and should be re-hashed on next login.
 */
export function needsPasswordRehash(storedHash: string): boolean {
  if (!storedHash.startsWith("pbkdf2$")) return true; // legacy "salt:hash" (10k)
  const iterations = Number.parseInt(storedHash.split("$")[1], 10);
  return !Number.isFinite(iterations) || iterations < PBKDF2_ITERATIONS;
}

/**
 * Constant-time string equality. Hashes both inputs to fixed-length digests so
 * the comparison time does not leak length or content (use for secrets/PINs).
 */
export function safeStrEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(String(a), "utf8").digest();
  const hb = createHash("sha256").update(String(b), "utf8").digest();
  return timingSafeEqual(ha, hb);
}

/**
 * Generates a cryptographically secure 6-digit numeric PIN.
 */
export function generateNumericPin(): string {
  const val = randomBytes(4).readUInt32BE(0);
  const pin = (val % 900000) + 100000;
  return pin.toString();
}

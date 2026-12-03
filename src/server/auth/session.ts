import { cookies } from "next/headers";
import crypto from "crypto";
import { eq } from "drizzle-orm";
import { env } from "@/server/env";
import { db } from "@/db";
import { applications } from "@/db/schema";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

/** 24 hours — enough time to complete the multi-step form */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

/** Hard limit from login, however active the session stays */
export const SESSION_ABSOLUTE_MAX_AGE_SECONDS = 60 * 60 * 24 * 3;

const COOKIE_NAME = "dpst_session";

function getKey(): Buffer {
  return crypto.createHash("sha256").update(env.SESSION_SECRET).digest();
}

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });

  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");

  const tag = cipher.getAuthTag();

  return JSON.stringify({
    i: iv.toString("hex"),
    t: tag.toString("hex"),
    e: encrypted,
  });
}

export function decrypt(encryptedJson: string): string {
  try {
    const { i, t, e } = JSON.parse(encryptedJson);
    const iv = Buffer.from(i, "hex");
    const tag = Buffer.from(t, "hex");
    const key = getKey();
    // A truncated tag would make forging a token far easier
    if (iv.length !== IV_LENGTH || tag.length !== AUTH_TAG_LENGTH) throw new Error("bad length");

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(e, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch {
    throw new Error("Invalid session token");
  }
}

function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
    priority: "high" as const,
  };
}

type SessionToken = {
  nationalId: string;
  /** Fingerprint of the password hash at login: any password change ends the session */
  pv: string;
  /** Issued-at (ms); kept across refreshes so the absolute limit holds */
  iat: number;
};

/**
 * Ties a session to the password it was created with. Whoever changes the password
 * (applicant reset, staff tool, rehash on login) only has to write `password_hash`;
 * sessions made before it stop working by themselves.
 */
export function passwordFingerprint(passwordHash: string | null | undefined): string {
  return crypto
    .createHmac("sha256", getKey())
    .update(`pv:${passwordHash ?? ""}`)
    .digest("hex")
    .slice(0, 32);
}

function parseToken(token: string): SessionToken | null {
  try {
    const parsed = JSON.parse(decrypt(token)) as Partial<SessionToken>;
    if (
      typeof parsed.nationalId !== "string" ||
      !parsed.nationalId ||
      typeof parsed.pv !== "string" ||
      typeof parsed.iat !== "number"
    ) {
      return null;
    }
    const age = Date.now() - parsed.iat;
    if (age < 0 || age > SESSION_ABSOLUTE_MAX_AGE_SECONDS * 1000) return null;
    return parsed as SessionToken;
  } catch {
    return null;
  }
}

function remainingSeconds(iat: number) {
  const left = Math.floor((iat + SESSION_ABSOLUTE_MAX_AGE_SECONDS * 1000 - Date.now()) / 1000);
  return Math.max(0, Math.min(SESSION_MAX_AGE_SECONDS, left));
}

/**
 * Starts a new session. Pass the password hash currently stored for the applicant.
 */
export async function setSession(payload: { nationalId: string; passwordHash?: string | null }) {
  const token: SessionToken = {
    nationalId: payload.nationalId,
    pv: passwordFingerprint(payload.passwordHash),
    iat: Date.now(),
  };
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, encrypt(JSON.stringify(token)), sessionCookieOptions());
}

/**
 * Extends the cookie after activity (draft save, etc.). Keeps the original issue time,
 * so it never extends past SESSION_ABSOLUTE_MAX_AGE_SECONDS.
 */
export async function refreshSession(payload: { nationalId: string }) {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const parsed = token ? parseToken(token) : null;
  if (!token || !parsed || parsed.nationalId !== payload.nationalId) return;
  cookieStore.set(COOKIE_NAME, token, sessionCookieOptions(remainingSeconds(parsed.iat)));
}

/**
 * Returns the logged-in applicant, or null. Checks the database so that a password
 * change or a logout (`sessionsRevokedAt`) ends every copy of the cookie.
 */
export async function getSession(): Promise<{ nationalId: string } | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    const parsed = parseToken(token);
    if (!parsed) return null;

    const account = await db.query.applications.findFirst({
      where: eq(applications.nationalId, parsed.nationalId),
      columns: { passwordHash: true, sessionsRevokedAt: true },
    });
    if (parsed.pv !== passwordFingerprint(account?.passwordHash)) return null;
    if (account?.sessionsRevokedAt && parsed.iat <= new Date(account.sessionsRevokedAt).getTime()) {
      return null;
    }
    return { nationalId: parsed.nationalId };
  } catch {
    return null;
  }
}

/**
 * Logs out: clears this browser's cookie and revokes every other session of the applicant.
 */
export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const parsed = token ? parseToken(token) : null;
  try {
    if (parsed) {
      // Not `updatedAt`: logging out doesn't change the application
      await db
        .update(applications)
        .set({ sessionsRevokedAt: new Date() })
        .where(eq(applications.nationalId, parsed.nationalId));
    }
  } finally {
    cookieStore.delete(COOKIE_NAME);
  }
}

export async function isApplicantLoggedIn(): Promise<boolean> {
  const session = await getSession();
  return session !== null;
}

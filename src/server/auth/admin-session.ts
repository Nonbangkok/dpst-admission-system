import { cookies } from "next/headers";
import crypto from "crypto";
import { env } from "@/server/env";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

/** Admin session lifespan: 2 hours (PDPA compliant secure timeout) */
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 2;

/** Hard limit from login; activity no longer extends a session past this */
export const ADMIN_SESSION_ABSOLUTE_MAX_AGE_SECONDS = 60 * 60 * 8;

const COOKIE_NAME = "dpst_admin_session";

function getKey(): Buffer {
  return crypto.createHash("sha256").update(env.SESSION_SECRET).digest();
}

export function encryptAdmin(text: string): string {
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

export function decryptAdmin(encryptedJson: string): string {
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
    throw new Error("Invalid admin session token");
  }
}

function adminSessionCookieOptions(maxAge = ADMIN_SESSION_MAX_AGE_SECONDS) {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict" as const,
    path: "/", // Strictly tied to root path for general upload gateway visibility & __Host- production compliance
    maxAge,
    priority: "high" as const,
  };
}

/**
 * Every admin session carries this value and is rejected once it changes. Changing
 * ADMIN_PASSWORD, ADMIN_USERNAME or ADMIN_SESSION_VERSION in the environment (and
 * restarting) therefore logs out all admin sessions.
 */
function adminSessionVersion(): string {
  return crypto
    .createHmac("sha256", getKey())
    .update(`admin:${env.ADMIN_USERNAME}:${env.ADMIN_PASSWORD}:${process.env.ADMIN_SESSION_VERSION ?? ""}`)
    .digest("hex")
    .slice(0, 32);
}

type AdminToken = {
  username: string;
  role: "admin";
  lastActiveAt: number;
  /** Login time (ms); not moved by activity */
  iat: number;
  v: string;
};

function writeAdminToken(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  token: AdminToken
) {
  const left = Math.floor((token.iat + ADMIN_SESSION_ABSOLUTE_MAX_AGE_SECONDS * 1000 - Date.now()) / 1000);
  const maxAge = Math.max(0, Math.min(ADMIN_SESSION_MAX_AGE_SECONDS, left));
  cookieStore.set(COOKIE_NAME, encryptAdmin(JSON.stringify(token)), adminSessionCookieOptions(maxAge));
}

export async function setAdminSession(payload: { username: string; role: "admin" }) {
  const now = Date.now();
  const cookieStore = await cookies();
  writeAdminToken(cookieStore, {
    username: payload.username,
    role: "admin",
    lastActiveAt: now,
    iat: now,
    v: adminSessionVersion(),
  });
}

export async function getAdminSession(): Promise<{ username: string; role: "admin" } | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    const decrypted = decryptAdmin(token);
    const parsed = JSON.parse(decrypted) as Partial<AdminToken>;
    if (
      parsed.role !== "admin" ||
      !parsed.username ||
      typeof parsed.username !== "string" ||
      typeof parsed.lastActiveAt !== "number" ||
      typeof parsed.iat !== "number" ||
      parsed.v !== adminSessionVersion()
    ) {
      return null;
    }

    const now = Date.now();
    const inactiveTime = now - parsed.lastActiveAt;
    const ONE_HOUR = 60 * 60 * 1000;
    const age = now - parsed.iat;
    if (inactiveTime > ONE_HOUR || age < 0 || age > ADMIN_SESSION_ABSOLUTE_MAX_AGE_SECONDS * 1000) {
      // Inactivity limit of 1 hour or the absolute lifetime exceeded! Clear session.
      try {
        cookieStore.delete(COOKIE_NAME);
      } catch {
        // Ignore error when called in Server Components rendering phase
      }
      return null;
    }

    // Slide the inactivity window (the absolute limit stays fixed)
    try {
      writeAdminToken(cookieStore, {
        username: parsed.username,
        role: "admin",
        lastActiveAt: now,
        iat: parsed.iat,
        v: parsed.v,
      });
    } catch {
      // Ignore error when called in Server Components rendering phase
    }

    return { username: parsed.username, role: "admin" };
  } catch {
    return null;
  }
}

export async function destroyAdminSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function isAdminLoggedIn(): Promise<boolean> {
  const session = await getAdminSession();
  return session !== null;
}

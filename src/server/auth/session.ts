import { cookies } from "next/headers";
import crypto from "crypto";
import { env } from "@/server/env";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getKey(): Buffer {
  return crypto.createHash("sha256").update(env.SESSION_SECRET).digest();
}

/**
 * Encrypts a text payload using AES-256-GCM
 */
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");

  const tag = cipher.getAuthTag();

  return JSON.stringify({
    i: iv.toString("hex"),
    t: tag.toString("hex"),
    e: encrypted,
  });
}

/**
 * Decrypts an encrypted payload using AES-256-GCM
 */
export function decrypt(encryptedJson: string): string {
  try {
    const { i, t, e } = JSON.parse(encryptedJson);
    const iv = Buffer.from(i, "hex");
    const tag = Buffer.from(t, "hex");
    const key = getKey();

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(e, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch {
    throw new Error("Invalid session token");
  }
}

/**
 * Sets a secure, httpOnly, sameSite session cookie for the logged-in student
 */
export async function setSession(payload: { nationalId: string }) {
  const token = encrypt(JSON.stringify(payload));
  const cookieStore = await cookies();
  cookieStore.set("dpst_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 2, // 2 hours
    path: "/",
  });
}

/**
 * Retrieves the currently active session decrypted payload
 */
export async function getSession(): Promise<{ nationalId: string } | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("dpst_session")?.value;
    if (!token) return null;
    const decrypted = decrypt(token);
    return JSON.parse(decrypted);
  } catch {
    return null;
  }
}

/**
 * Destroys the active session cookie
 */
export async function destroySession() {
  const cookieStore = await cookies();
  cookieStore.delete("dpst_session");
}
export async function isApplicantLoggedIn(): Promise<boolean> {
  const session = await getSession();
  return session !== null;
}

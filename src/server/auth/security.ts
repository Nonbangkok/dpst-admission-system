import { db } from "@/db";
import { auditLogs, loginAttempts } from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { getAdminSession } from "./admin-session";

/**
 * Gets the client IP address from the request headers.
 */
export async function getClientIp(): Promise<string> {
  try {
    const headerList = await headers();
    const forwardedFor = headerList.get("x-forwarded-for");
    if (forwardedFor) {
      return forwardedFor.split(",")[0].trim();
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

/**
 * Checks if the IP address is currently blocked due to excessive failed login attempts.
 * If blocked, throws an Error with a user-friendly message.
 */
export async function checkRateLimit(ipAddress: string): Promise<void> {
  const record = await db.query.loginAttempts.findFirst({
    where: eq(loginAttempts.ipAddress, ipAddress),
  });

  if (record && record.blockedUntil) {
    const blockedUntil = new Date(record.blockedUntil);
    const now = new Date();
    
    if (blockedUntil > now) {
      const waitMinutes = Math.ceil((blockedUntil.getTime() - now.getTime()) / (60 * 1000));
      throw new Error(`คุณถูกระงับการเข้าสู่ระบบชั่วคราว กรุณาลองอีกครั้งในอีก ${waitMinutes} นาที`);
    } else {
      // Block period has expired, reset attempts in DB
      await db
        .update(loginAttempts)
        .set({
          attempts: 0,
          blockedUntil: null,
          lastAttemptAt: new Date(),
        })
        .where(eq(loginAttempts.ipAddress, ipAddress));
    }
  }
}

/**
 * Increments failed attempts for an IP address.
 * Blocks the IP for 15 minutes after 5 consecutive failures.
 */
export async function incrementFailedAttempts(ipAddress: string): Promise<{ attempts: number; blockedUntil: Date | null }> {
  const record = await db.query.loginAttempts.findFirst({
    where: eq(loginAttempts.ipAddress, ipAddress),
  });

  const now = new Date();
  let attempts = 1;
  let blockedUntil: Date | null = null;

  if (record) {
    attempts = record.attempts + 1;
    if (attempts >= 5) {
      blockedUntil = new Date(now.getTime() + 15 * 60 * 1000); // Block for 15 minutes
    }
    
    await db
      .update(loginAttempts)
      .set({
        attempts,
        blockedUntil,
        lastAttemptAt: now,
      })
      .where(eq(loginAttempts.ipAddress, ipAddress));
  } else {
    await db.insert(loginAttempts).values({
      ipAddress,
      attempts: 1,
      lastAttemptAt: now,
      blockedUntil: null,
    });
  }

  return { attempts, blockedUntil };
}

/**
 * Resets failed login attempts for an IP address upon successful login.
 */
export async function resetFailedAttempts(ipAddress: string): Promise<void> {
  await db
    .update(loginAttempts)
    .set({
      attempts: 0,
      blockedUntil: null,
      lastAttemptAt: new Date(),
    })
    .where(eq(loginAttempts.ipAddress, ipAddress));
}

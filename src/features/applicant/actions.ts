"use server";

import { db } from "@/db";
import { applications, courseGrades } from "@/db/schema";
import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import {
  applicationFormSchema,
  calculateAndVerifyGpas,
  validateThaiNationalId,
} from "./validation";
import { normalizePhoneNumber } from "./phone";
import {
  getSession,
  setSession,
  refreshSession,
  destroySession,
} from "@/server/auth/session";
import { getSystemSettings } from "@/lib/system-settings";
import { describeRegistrationPhase, getRegistrationPhase, isRegistrationClosed } from "@/lib/registration-window";
import {
  getClientIp,
  checkRateLimit,
  consumeLoginAttempt,
  bumpAttemptCounter,
  resetFailedAttempts,
  hashPassword,
  verifyPassword,
  generateNumericPin,
  needsPasswordRehash,
} from "@/server/auth/security";
import { sendResetPinEmail } from "@/server/utils/email";
import { checkInMemoryRateLimit } from "@/server/rate-limit";
import { getErrorMessage } from "@/server/error-message";

function parseDatabaseError(error: unknown, defaultMessage: string): string {
  if (error instanceof Error) {
    // Drizzle puts the SQL text in `message`; the database's own message is in `cause`
    const errMsg = (error.cause instanceof Error ? error.cause.message : error.message) || "";
    
    // 1. Unique Constraints
    if (errMsg.includes("applications_announcement_order_unique") || errMsg.includes("announcement_order")) {
      return "ลำดับประกาศผลสอบรอบแรกนี้ถูกใช้งานในระบบแล้ว กรุณาตรวจสอบเลขลำดับที่ถูกต้องของคุณจากประกาศผลสอบรอบแรก";
    }
    if (errMsg.includes("applications_national_id_unique") || errMsg.includes("national_id")) {
      return "เลขประจำตัวประชาชนนี้มีอยู่ในระบบแล้ว หากคุณเคยลงทะเบียนแล้วกรุณาเข้าสู่ระบบด้วยเลขประจำตัวประชาชนเพื่อเข้าใช้งาน";
    }
    
    // 2. Value Too Long (String limit exceeded)
    if (errMsg.includes("value too long") || errMsg.includes("character varying")) {
      if (errMsg.includes("address_zipcode")) {
        return "รหัสไปรษณีย์ต้องมีความยาวไม่เกิน 5 หลัก กรุณาตรวจสอบอีกครั้ง";
      }
      if (errMsg.includes("phone") || errMsg.includes("guardian_phone")) {
        return "เบอร์โทรศัพท์ติดต่อมีความยาวเกินกำหนด (สูงสุด 20 อักขระ) กรุณาตรวจสอบและเว้นช่องว่างหรืออักขระพิเศษออก";
      }
      if (errMsg.includes("national_id")) {
        return "เลขประจำตัวประชาชนต้องมีความยาว 13 หลักพอดี กรุณาตรวจสอบอีกครั้ง";
      }
      return "มีข้อมูลบางช่องที่คุณกรอกมีความยาวเกินขอบเขตจำกัดของระบบ กรุณาตรวจสอบความยาวของข้อมูลที่กรอกอีกครั้ง";
    }

    // 3. Numeric Overflow / Value Out of Range
    if (errMsg.includes("numeric field overflow") || errMsg.includes("out of range")) {
      return "ตัวเลขคะแนน เกรดเฉลี่ย หรือหน่วยกิตรายวิชาที่คุณกรอกมีค่าเกินขอบเขตปกติ (เช่น เกรดเฉลี่ยสูงสุดคือ 4.00) กรุณาตรวจสอบอีกครั้ง";
    }

    // 4. Foreign Key Constraints (References invalid/deleted parent)
    if (errMsg.includes("violates foreign key constraint")) {
      return "ระบบตรวจไม่พบข้อมูลอ้างอิงใบสมัครที่ถูกต้องในฐานข้อมูล เซสชันของคุณอาจจะหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง";
    }

    // 5. Not-Null Constraints (Missing required fields)
    if (errMsg.includes("violates not-null constraint") || errMsg.includes("null value in column")) {
      return "กรุณากรอกข้อมูลในทุกช่องที่จำเป็นให้ครบถ้วนก่อนบันทึกข้อมูล";
    }

    // 6. DB Connection / Timeout Errors
    if (
      errMsg.includes("ECONNREFUSED") ||
      errMsg.includes("connection") ||
      errMsg.includes("timeout") ||
      errMsg.includes("deadlock")
    ) {
      return "การเชื่อมต่อฐานข้อมูลขัดข้องหรือหมดเวลาชั่วคราว กรุณาเว้นช่วงเวลาสักครู่แล้วลองกดส่งข้อมูลใหม่อีกครั้ง";
    }
    
    return getErrorMessage(error, defaultMessage);
  }
  return defaultMessage;
}

/** Largest value the integer `announcement_order` column can hold. */
const MAX_ANNOUNCEMENT_ORDER = 2147483647;

function announcementOrderTakenMessage(order: number): string {
  return `ลำดับประกาศผลสอบรอบแรกนี้ (ลำดับที่ ${order}) ถูกใช้โดยใบสมัครอื่นที่ส่งแล้ว กรุณาตรวจสอบเลขลำดับที่ถูกต้องของคุณจากประกาศผลสอบรอบแรก หากมั่นใจว่าถูกต้อง กรุณาติดต่อเจ้าหน้าที่`;
}

/** Another applicant's sent (non-draft) application that already holds this order, if any. */
async function findSubmittedApplicationWithOrder(order: number, ownNationalId: string) {
  if (!Number.isInteger(order) || order <= 0 || order > MAX_ANNOUNCEMENT_ORDER) return null;
  const [taken] = await db
    .select({ id: applications.id })
    .from(applications)
    .where(
      and(
        eq(applications.announcementOrder, order),
        ne(applications.nationalId, ownNationalId),
        ne(applications.status, "draft"),
      ),
    )
    .limit(1);
  return taken ?? null;
}

function isAnnouncementOrderConflict(error: unknown): boolean {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  const pgError = cause as { code?: string; constraint_name?: string; message?: string };
  return (
    pgError?.code === "23505" &&
    `${pgError.constraint_name ?? ""} ${pgError.message ?? ""}`.includes("announcement_order")
  );
}

function mapApplicationForClient(app: {
  grades: { credit: string; grade: string; [key: string]: unknown }[];
  gpax: string | null;
  mathGpa: string | null;
  scienceGpa: string | null;
  englishGpa: string | null;
  [key: string]: unknown;
}) {
  return {
    ...app,
    // Never send credentials to the browser
    passwordHash: undefined,
    resetPin: undefined,
    resetPinExpiresAt: undefined,
    sessionsRevokedAt: undefined,
    gpax: app.gpax ? parseFloat(app.gpax) : null,
    mathGpa: app.mathGpa ? parseFloat(app.mathGpa) : null,
    scienceGpa: app.scienceGpa ? parseFloat(app.scienceGpa) : null,
    englishGpa: app.englishGpa ? parseFloat(app.englishGpa) : null,
    submittedAt: app.submittedAt instanceof Date ? app.submittedAt.toISOString() : app.submittedAt,
    reviewedAt: app.reviewedAt instanceof Date ? app.reviewedAt.toISOString() : app.reviewedAt,
    rankedAt: app.rankedAt instanceof Date ? app.rankedAt.toISOString() : app.rankedAt,
    exportedAt: app.exportedAt instanceof Date ? app.exportedAt.toISOString() : app.exportedAt,
    createdAt: app.createdAt instanceof Date ? app.createdAt.toISOString() : app.createdAt,
    updatedAt: app.updatedAt instanceof Date ? app.updatedAt.toISOString() : app.updatedAt,
    grades: app.grades.map((g) => ({
      ...g,
      credit: parseFloat(g.credit),
      grade: parseFloat(g.grade),
    })),
  };
}

/** Loose per-IP limit on auth requests; a whole school may share one IP */
async function checkAuthIpLimit(): Promise<string> {
  const ipAddress = await getClientIp();
  if (!checkInMemoryRateLimit(`auth:${ipAddress}`, 300, 15 * 60 * 1000)) {
    throw new Error("มีการเข้าสู่ระบบจากเครือข่ายนี้มากเกินไป กรุณาลองใหม่ในอีก 15 นาที");
  }
  return ipAddress;
}

/**
 * Counts one password or PIN attempt BEFORE the secret is checked, and throws if the
 * applicant is blocked. Counted per applicant and IP (one student's mistakes don't block
 * a whole school) and per applicant across all IPs (rotating IPs doesn't help a guesser).
 * Returns the keys to clear once the secret is right.
 */
async function consumeApplicantAttempt(nationalId: string): Promise<string[]> {
  const ipAddress = await checkAuthIpLimit();
  const accountKey = nationalId.slice(0, 13);
  const ipKey = `${accountKey}@${ipAddress}`;
  await consumeLoginAttempt([
    { key: ipKey, limit: 5 },
    { key: accountKey, limit: 20 },
  ]);
  return [ipKey, accountKey];
}

async function clearApplicantAttempts(keys: string[]) {
  for (const key of keys) await resetFailedAttempts(key);
}

/** A PIN is void after this many wrong tries; the applicant must request a new one */
const MAX_WRONG_PIN_TRIES = 5;

function pinTriesKey(nationalId: string) {
  return `pin-tries:${nationalId.slice(0, 13)}`;
}

/**
 * Shared check for the reset PIN: rate limits, expiry, and burning the PIN after
 * MAX_WRONG_PIN_TRIES wrong tries. Never touches `updatedAt`.
 */
async function checkResetPin(
  nationalId: string,
  pin: string
): Promise<
  { ok: true; appId: number; pinHash: string; attemptKeys: string[] } | { ok: false; error: string }
> {
  if (!validateThaiNationalId(nationalId)) {
    return { ok: false, error: "เลขประจำตัวประชาชนไม่ถูกต้องตามรูปแบบของกระทรวงมหาดไทย" };
  }

  let attemptKeys: string[];
  try {
    attemptKeys = await consumeApplicantAttempt(nationalId);
  } catch (error: unknown) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "พยายามกรอกรหัส PIN ผิดบ่อยเกินไป กรุณาลองใหม่ภายหลัง",
    };
  }

  const app = await db.query.applications.findFirst({
    where: eq(applications.nationalId, nationalId),
    columns: { id: true, resetPin: true, resetPinExpiresAt: true },
  });

  if (!app || !app.resetPin || !app.resetPinExpiresAt) {
    return { ok: false, error: "รหัส PIN ไม่ถูกต้องหรือยังไม่ได้ทำการร้องขอรหัสใหม่" };
  }

  if (new Date() > new Date(app.resetPinExpiresAt)) {
    return { ok: false, error: "รหัส PIN นี้หมดอายุแล้ว กรุณาทำการร้องขอรหัสใหม่อีกครั้ง" };
  }

  if (!(await verifyPassword(pin, app.resetPin))) {
    const { attempts } = await bumpAttemptCounter({
      key: pinTriesKey(nationalId),
      limit: 1_000_000, // only counting here; the PIN itself gets voided
    });
    if (attempts >= MAX_WRONG_PIN_TRIES) {
      await db
        .update(applications)
        .set({ resetPin: null, resetPinExpiresAt: null })
        .where(eq(applications.id, app.id));
      return {
        ok: false,
        error: "กรอกรหัส PIN ผิดเกินกำหนด รหัส PIN นี้ถูกยกเลิกแล้ว กรุณาขอรหัส PIN ใหม่อีกครั้ง",
      };
    }
    return { ok: false, error: "รหัส PIN ไม่ถูกต้อง กรุณาตรวจสอบและลองใหม่อีกครั้ง" };
  }

  return { ok: true, appId: app.id, pinHash: app.resetPin, attemptKeys };
}

async function isRegistrationClosedFor(nationalId: string) {
  const app = await db.query.applications.findFirst({
    where: eq(applications.nationalId, nationalId),
    columns: { status: true },
  });
  return isRegistrationClosed(getSystemSettings(), app?.status);
}

async function findOrCreateDraftApplication(nationalId: string) {
  let app = await db.query.applications.findFirst({
    where: eq(applications.nationalId, nationalId),
  });

  if (!app) {
    const [created] = await db
      .insert(applications)
      .values({
        nationalId,
        status: "draft",
        title: "",
        firstName: "",
        lastName: "",
        announcementOrder: null,
        phone: "",
        guardianPhone: "",
        addressNo: "",
        addressSubdistrict: "",
        addressDistrict: "",
        addressProvince: "",
        addressZipcode: "",
        schoolName: "",
        schoolProvince: "",
      })
      .returning();
    app = created;
  }

  return app;
}

/**
 * Validates and logs in an applicant using their 13-digit National ID and password.
 */
export async function loginApplicant(nationalId: string, password?: string) {
  if (!validateThaiNationalId(nationalId)) {
    return {
      success: false,
      error: "เลขประจำตัวประชาชนไม่ถูกต้องตามรูปแบบของกระทรวงมหาดไทย",
    };
  }

  // 1. Rate Limiting: the attempt is counted before the password is checked
  let attemptKeys: string[];
  try {
    attemptKeys = await consumeApplicantAttempt(nationalId);
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "คุณถูกบล็อกการเข้าสู่ระบบชั่วคราว",
    };
  }

  // 2. Find the existing application
  const existingApp = await db.query.applications.findFirst({
    where: eq(applications.nationalId, nationalId),
    with: {
      grades: true,
      attachments: true,
    },
  });

  if (!existingApp) {
    return {
      success: false,
      error: "ไม่พบเลขประจำตัวประชาชนนี้ในระบบ กรุณาลงทะเบียนสมัครใหม่",
    };
  }

  // 3. Legacy account (no password yet): the owner must set one via the emailed PIN
  if (!existingApp.passwordHash) {
    return {
      success: true,
      isLegacy: true,
      nationalId,
    };
  }

  // 4. Verify password
  if (!password) {
    return {
      success: false,
      error: "กรุณากรอกรหัสผ่าน",
    };
  }

  const isPasswordValid = await verifyPassword(password, existingApp.passwordHash);
  if (!isPasswordValid) {
    return {
      success: false,
      error: "รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง",
    };
  }

  // Success: reset attempts
  await clearApplicantAttempts(attemptKeys);

  // Opportunistically upgrade legacy / low-iteration password hashes.
  // Done before the session is made, since the session is tied to the stored hash.
  let currentHash = existingApp.passwordHash;
  if (needsPasswordRehash(currentHash)) {
    try {
      const upgraded = await hashPassword(password);
      await db
        .update(applications)
        .set({ passwordHash: upgraded })
        .where(eq(applications.id, existingApp.id));
      currentHash = upgraded;
    } catch {
      // Non-fatal: login still succeeds even if the rehash write fails.
    }
  }

  await setSession({ nationalId, passwordHash: currentHash });

  const isLocked = ["ranked", "exported"].includes(existingApp.status);
  return {
    success: true,
    isNew: false,
    isLocked,
    isLegacy: false,
    application: mapApplicationForClient(existingApp),
  };
}

/**
 * Registers a new candidate and pre-creates their draft application.
 */
export async function registerApplicant(input: {
  nationalId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  password?: string;
}) {
  const settings = getSystemSettings();
  if (isRegistrationClosed(settings)) {
    return {
      success: false,
      error:
        getRegistrationPhase(settings) === "not_open_yet"
          ? describeRegistrationPhase(settings)
          : "ระบบปิดรับสมัครแล้ว ไม่สามารถลงทะเบียนใหม่ได้",
    };
  }

  if (!validateThaiNationalId(input.nationalId)) {
    return {
      success: false,
      error: "เลขประจำตัวประชาชนไม่ถูกต้องตามรูปแบบของกระทรวงมหาดไทย",
    };
  }

  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    return {
      success: false,
      error: "กรุณากรอกอีเมลให้ถูกต้องตามรูปแบบ",
    };
  }

  if (!input.password || input.password.length < 8) {
    return {
      success: false,
      error: "รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร",
    };
  }

  // Each registration hashes a password (~0.1s of CPU), so cap how often one IP can do it.
  // Loose enough for a school computer lab behind one IP.
  const ipAddress = await getClientIp();
  if (!checkInMemoryRateLimit(`register:${ipAddress}`, 30, 15 * 60 * 1000)) {
    return {
      success: false,
      error: "มีการลงทะเบียนจากเครือข่ายนี้บ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
    };
  }

  // Check if nationalId already exists
  const existing = await db.query.applications.findFirst({
    where: eq(applications.nationalId, input.nationalId),
  });

  if (existing) {
    return {
      success: false,
      error: "เลขประจำตัวประชาชนนี้มีอยู่ในระบบแล้ว กรุณาเข้าสู่ระบบ",
    };
  }

  const hashedPassword = await hashPassword(input.password);

  try {
    const [created] = await db
      .insert(applications)
      .values({
        nationalId: input.nationalId,
        email: input.email,
        firstName: (input.firstName || "").trim(),
        lastName: (input.lastName || "").trim(),
        passwordHash: hashedPassword,
        status: "draft",
        title: "",
        announcementOrder: null,
        phone: "",
        guardianPhone: "",
        addressNo: "",
        addressSubdistrict: "",
        addressDistrict: "",
        addressProvince: "",
        addressZipcode: "",
        schoolName: "",
        schoolProvince: "",
      })
      .returning();

    await setSession({ nationalId: input.nationalId, passwordHash: hashedPassword });

    const draftWithRelations = await db.query.applications.findFirst({
      where: eq(applications.id, created.id),
      with: { grades: true, attachments: true },
    });

    return {
      success: true,
      isNew: true,
      isLocked: false,
      application: draftWithRelations ? mapApplicationForClient(draftWithRelations) : null,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: parseDatabaseError(error, "ลงทะเบียนไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"),
    };
  }
}

/**
 * Requests a 6-digit reset PIN to be logged / sent to the candidate's email.
 */
export async function requestPasswordResetPin(nationalId: string, email: string) {
  if (!validateThaiNationalId(nationalId)) {
    return {
      success: false,
      error: "เลขประจำตัวประชาชนไม่ถูกต้องตามรูปแบบของกระทรวงมหาดไทย",
    };
  }

  // Throttle: an applicant blocked for wrong attempts cannot keep requesting PINs.
  let ipAddress: string;
  try {
    ipAddress = await checkAuthIpLimit();
    await checkRateLimit(`${nationalId}@${ipAddress}`);
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "คุณส่งคำขอบ่อยเกินไป กรุณาลองใหม่ภายหลัง",
    };
  }

  // Every request from this IP counts, including a wrong email, so nobody can guess an
  // address. The IP-wide limit is loose because a whole school may share one IP.
  const windowMs = 60 * 60 * 1000;
  const tooManyRequests = {
    success: false,
    error: "คุณขอรหัส PIN บ่อยเกินไป กรุณาลองใหม่อีกครั้งใน 1 ชั่วโมง",
  };
  if (
    !checkInMemoryRateLimit(`pin:${nationalId}@${ipAddress}`, 5, windowMs) ||
    !checkInMemoryRateLimit(`pin-ip:${ipAddress}`, 60, windowMs)
  ) {
    return tooManyRequests;
  }

  const app = await db.query.applications.findFirst({
    where: eq(applications.nationalId, nationalId),
  });

  if (!app) {
    return {
      success: false,
      error: "ไม่พบเลขประจำตัวประชาชนนี้ในระบบ",
    };
  }

  if (!app.email || app.email.trim().toLowerCase() !== email.trim().toLowerCase()) {
    return {
      success: false,
      error: "อีเมลไม่ตรงกับข้อมูลในระบบ กรุณาตรวจสอบและกรอกใหม่อีกครั้ง",
    };
  }

  // Only requests with the right email count against the applicant across all IPs, so a
  // stranger who just knows the national ID can't use up the owner's PIN requests.
  if (!checkInMemoryRateLimit(`pin:${nationalId}`, 5, windowMs)) {
    return tooManyRequests;
  }

  const pin = generateNumericPin();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins expiry

  // Not `updatedAt`: a PIN isn't an edit to the application, and bumping it would make the
  // server copy win over the applicant's unsent local edits
  await db
    .update(applications)
    .set({
      resetPin: await hashPassword(pin), // store a hash; the plaintext PIN is only emailed
      resetPinExpiresAt: expiresAt,
    })
    .where(eq(applications.id, app.id));
  await resetFailedAttempts(pinTriesKey(nationalId)); // a new PIN gets fresh tries

  try {
    await sendResetPinEmail(app.email, pin);
  } catch (err) {
    console.error("Failed to send reset PIN email:", err instanceof Error ? err.message : err);
    return {
      success: false,
      error: "ระบบไม่สามารถส่งอีเมลรหัส PIN ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งภายหลัง หรือติดต่อเจ้าหน้าที่",
    };
  }

  return {
    success: true,
    message: "ระบบได้ส่งรหัส PIN ไปยังอีเมลของคุณแล้ว กรุณาตรวจสอบในกล่องจดหมาย",
  };
}

/**
 * Verifies if the reset PIN is valid and not expired.
 */
export async function verifyResetPin(input: {
  nationalId: string;
  pin: string;
}) {
  if (!input.pin || input.pin.length !== 6) {
    return {
      success: false,
      error: "รหัส PIN ต้องมีความยาว 6 หลัก",
    };
  }

  const check = await checkResetPin(input.nationalId, input.pin);
  if (!check.ok) {
    return { success: false, error: check.error };
  }

  await clearApplicantAttempts(check.attemptKeys);
  return {
    success: true,
  };
}

/**
 * Resets candidate password using the 6-digit OTP PIN.
 */
export async function resetPasswordWithPin(input: {
  nationalId: string;
  pin: string;
  password?: string;
}) {
  if (!input.pin || input.pin.length !== 6) {
    return {
      success: false,
      error: "รหัส PIN ต้องมีความยาว 6 หลัก",
    };
  }

  if (!input.password || input.password.length < 8) {
    return {
      success: false,
      error: "รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร",
    };
  }

  const check = await checkResetPin(input.nationalId, input.pin);
  if (!check.ok) {
    return { success: false, error: check.error };
  }

  await clearApplicantAttempts(check.attemptKeys);
  const hashedPassword = await hashPassword(input.password);

  // Changing the hash ends every existing session (see getSession). Matching on the PIN
  // hash makes the PIN single-use even if two resets race. No `updatedAt`: not an edit.
  const updated = await db
    .update(applications)
    .set({
      passwordHash: hashedPassword,
      resetPin: null,
      resetPinExpiresAt: null,
    })
    .where(and(eq(applications.id, check.appId), eq(applications.resetPin, check.pinHash)))
    .returning({ id: applications.id });

  if (updated.length === 0) {
    return {
      success: false,
      error: "รหัส PIN ไม่ถูกต้องหรือยังไม่ได้ทำการร้องขอรหัสใหม่",
    };
  }

  return {
    success: true,
    message: "เปลี่ยนรหัสผ่านสำเร็จแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่",
  };
}

/**
 * Changes the recovery email (where reset PINs are sent). Needs the current password, so a
 * stolen session cookie alone can't redirect account recovery to someone else.
 */
export async function changeRecoveryEmail(input: { currentPassword: string; newEmail: string }) {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง" };
  }

  const newEmail = (input.newEmail || "").trim();
  if (!z.string().email().safeParse(newEmail).success) {
    return { success: false, error: "กรุณากรอกอีเมลให้ถูกต้องตามรูปแบบ" };
  }
  if (!input.currentPassword) {
    return { success: false, error: "กรุณากรอกรหัสผ่านปัจจุบัน" };
  }

  let attemptKeys: string[];
  try {
    attemptKeys = await consumeApplicantAttempt(session.nationalId);
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "คุณถูกบล็อกการเข้าสู่ระบบชั่วคราว",
    };
  }

  const app = await db.query.applications.findFirst({
    where: eq(applications.nationalId, session.nationalId),
    columns: { id: true, passwordHash: true },
  });
  if (!app?.passwordHash || !(await verifyPassword(input.currentPassword, app.passwordHash))) {
    return { success: false, error: "รหัสผ่านปัจจุบันไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง" };
  }

  await clearApplicantAttempts(attemptKeys);
  // No `updatedAt`: an account setting, not an edit to the application
  await db.update(applications).set({ email: newEmail }).where(eq(applications.id, app.id));

  return { success: true, email: newEmail, message: "เปลี่ยนอีเมลสำหรับกู้คืนบัญชีเรียบร้อยแล้ว" };
}

/**
 * Restores applicant session from httpOnly cookie (survives page refresh).
 */
export async function restoreApplicantSession() {
  const session = await getSession();
  if (!session) {
    return { success: false as const, loggedIn: false as const };
  }

  await refreshSession({ nationalId: session.nationalId });

  const existingApp = await db.query.applications.findFirst({
    where: eq(applications.nationalId, session.nationalId),
    with: { grades: true, attachments: true },
  });

  if (!existingApp) {
    return {
      success: true as const,
      loggedIn: true as const,
      nationalId: session.nationalId,
      isLocked: false,
      application: null,
    };
  }

  const isLocked = ["ranked", "exported"].includes(existingApp.status);

  return {
    success: true as const,
    loggedIn: true as const,
    nationalId: session.nationalId,
    isLocked,
    application: mapApplicationForClient(existingApp),
  };
}

export type SaveDraftInput = {
  step?: number;
  personal?: {
    title?: string;
    firstName?: string;
    lastName?: string;
    announcementOrder?: string | number;
  };
  contactAddress?: Record<string, string | undefined>;
  school?: { schoolName?: string; schoolProvince?: string };
  gpaxInput?: string;
  grades?: Array<{
    semester: number;
    courseCode?: string;
    credit?: number | string;
    grade?: number | string;
    subjectGroup?: string;
    courseName?: string;
  }>;
};

type LooseGradeInput = {
  semester?: string | number;
  courseCode?: string;
  credit?: string | number;
  grade?: string | number;
};

/**
 * Persists in-progress form data as draft (no full validation). Survives refresh.
 */
export async function saveApplicationDraft(input: SaveDraftInput) {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง" };
  }

  if (await isRegistrationClosedFor(session.nationalId)) {
    return { success: false, error: "ระบบรับสมัครปิดทำการแล้ว ไม่สามารถบันทึกข้อมูลแบบร่างได้" };
  }

  try {
    const app = await findOrCreateDraftApplication(session.nationalId);

    if (["ranked", "exported"].includes(app.status)) {
      return { success: false, error: "ใบสมัครถูกล็อกแล้ว ไม่สามารถบันทึกแบบร่างได้" };
    }

    // Submitted or approved data may only change through a new submission that staff review,
    // so those unsent edits stay in the applicant's browser. A rejected application is back
    // in edit mode, so its corrections are saved like a draft and survive a logout.
    if (app.status !== "draft" && app.status !== "rejected") {
      return { success: true, savedAt: null, localOnly: true };
    }

    const updatedAt = new Date();
    const patch: Record<string, unknown> = { updatedAt };

    // Values the database would refuse are left out, so one bad field never stops the
    // rest of the form from being saved.
    let order: number | null = null;
    if (input.personal) {
      if (input.personal.title !== undefined) patch.title = input.personal.title;
      if (input.personal.firstName) patch.firstName = input.personal.firstName;
      if (input.personal.lastName) patch.lastName = input.personal.lastName;
      if (input.personal.announcementOrder) {
        const parsed =
          typeof input.personal.announcementOrder === "string"
            ? parseInt(input.personal.announcementOrder, 10)
            : input.personal.announcementOrder;
        if (Number.isInteger(parsed) && parsed > 0 && parsed <= MAX_ANNOUNCEMENT_ORDER) order = parsed;
      }
    }

    if (input.contactAddress) {
      const c = input.contactAddress;
      // The email is the account's recovery route: it only changes through
      // changeRecoveryEmail, which asks for the current password.
      const phone = normalizePhoneNumber(c.phone);
      if (phone && phone.length <= 20) patch.phone = phone;
      const guardianPhone = normalizePhoneNumber(c.guardianPhone);
      if (guardianPhone && guardianPhone.length <= 20) patch.guardianPhone = guardianPhone;
      if (c.addressNo) patch.addressNo = c.addressNo;
      if (c.addressMoo !== undefined) patch.addressMoo = c.addressMoo || null;
      if (c.addressSoi !== undefined) patch.addressSoi = c.addressSoi || null;
      if (c.addressRoad !== undefined) patch.addressRoad = c.addressRoad || null;
      if (c.addressSubdistrict) patch.addressSubdistrict = c.addressSubdistrict;
      if (c.addressDistrict) patch.addressDistrict = c.addressDistrict;
      if (c.addressProvince) patch.addressProvince = c.addressProvince;
      if (c.addressZipcode && c.addressZipcode.length <= 5) patch.addressZipcode = c.addressZipcode;
    }

    if (input.school) {
      if (input.school.schoolName) patch.schoolName = input.school.schoolName;
      if (input.school.schoolProvince) patch.schoolProvince = input.school.schoolProvince;
    }

    if (input.gpaxInput && input.gpaxInput !== "" && !isNaN(parseFloat(input.gpaxInput))) {
      const gpax = parseFloat(input.gpaxInput);
      if (gpax >= 0 && gpax <= 4) patch.gpax = gpax.toFixed(2);
    }

    await db
      .update(applications)
      .set(patch as typeof applications.$inferInsert)
      // Never write over an application that staff approved/ranked meanwhile.
      .where(and(eq(applications.id, app.id), inArray(applications.status, ["draft", "rejected"])));

    // The announcement order is saved on its own: an order that is wrong or already
    // taken must not stop the name, phone and the rest from being saved.
    let warning: string | undefined;
    if (order !== null && order !== app.announcementOrder) {
      const takenBy = await findSubmittedApplicationWithOrder(order, session.nationalId);
      if (takenBy) {
        warning = announcementOrderTakenMessage(order);
      } else {
        try {
          await db
            .update(applications)
            .set({ announcementOrder: order })
            .where(eq(applications.id, app.id));
        } catch (error: unknown) {
          if (!isAnnouncementOrderConflict(error)) throw error;
          warning = announcementOrderTakenMessage(order);
        }
      }
    }

    if (input.grades && input.grades.length > 0) {
      const gradeValues = input.grades
        // Blank credits or grades are left out: storing them as 0 would look like a real grade
        .filter((g) => (g.courseCode || "").trim() !== "" && g.credit !== "" && g.credit != null && g.grade !== "" && g.grade != null)
        .map((g) => {
          const courseCode = (g.courseCode || "").trim().toUpperCase();
          const firstChar = courseCode.charAt(0);
          let subjectGroup = g.subjectGroup || "math";
          let courseName = g.courseName || `วิชาพื้นฐาน (${courseCode})`;
          if (firstChar === "ค") {
            subjectGroup = "math";
            courseName = `วิชาคณิตศาสตร์พื้นฐาน (${courseCode})`;
          } else if (firstChar === "ว") {
            subjectGroup = "science";
            courseName = `วิชาวิทยาศาสตร์พื้นฐาน (${courseCode})`;
          } else if (firstChar === "อ") {
            subjectGroup = "english";
            courseName = `วิชาภาษาอังกฤษพื้นฐาน (${courseCode})`;
          }

          return {
            applicationId: app.id,
            subjectGroup: subjectGroup as "math" | "science" | "english",
            semester: typeof g.semester === "string" ? parseInt(g.semester, 10) : g.semester,
            courseCode,
            courseName,
            credit: String(g.credit),
            grade: String(g.grade),
          };
        });

      await db.transaction(async (tx) => {
        await tx.delete(courseGrades).where(eq(courseGrades.applicationId, app.id));
        if (gradeValues.length > 0) await tx.insert(courseGrades).values(gradeValues);
      });
    }

    await refreshSession({ nationalId: session.nationalId });

    // The browser keeps this to tell its own autosave apart from a newer change elsewhere.
    return { success: true, savedAt: updatedAt.toISOString(), warning };
  } catch (error: unknown) {
    const message = parseDatabaseError(error, "บันทึกแบบร่างไม่สำเร็จ");
    return { success: false, error: message };
  }
}

/**
 * Logs out the applicant and clears their session cookie
 */
export async function logoutApplicant() {
  await destroySession();
  return { success: true };
}

/**
 * Handles the creation or update of an application.
 * Runs complete Zod validation, calculates and asserts minimum GPA criteria,
 * and executes database operations inside a single secure SQL Transaction.
 */
export async function submitOrUpdateApplication(input: unknown) {
  const session = await getSession();
  if (!session) {
    return {
      success: false,
      error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบด้วยเลขบัตรประชาชนใหม่อีกครั้ง",
    };
  }

  if (await isRegistrationClosedFor(session.nationalId)) {
    return {
      success: false,
      error: "ระบบรับสมัครปิดทำการแล้ว ไม่สามารถยื่นหรือแก้ไขใบสมัครได้",
    };
  }

  // 1. Process and Map Dynamic Form Input
  const rawInput =
    typeof input === "object" && input !== null
      ? (input as Record<string, unknown>)
      : {};
  const rawGrades = Array.isArray(rawInput.grades) ? rawInput.grades : [];
  const mappedGrades = rawGrades.map((row): LooseGradeInput => {
    if (typeof row === "object" && row !== null) {
      return row as LooseGradeInput;
    }
    return {};
  }).map((g) => {
    const courseCode = (g.courseCode || "").trim().toUpperCase();
    const firstChar = courseCode.charAt(0);
    
    // Auto-map subjectGroup and courseName
    let subjectGroup = "";
    let courseName = "";
    if (firstChar === "ค") {
      subjectGroup = "math";
      courseName = `วิชาคณิตศาสตร์พื้นฐาน (${courseCode})`;
    } else if (firstChar === "ว") {
      subjectGroup = "science";
      courseName = `วิชาวิทยาศาสตร์พื้นฐาน (${courseCode})`;
    } else if (firstChar === "อ") {
      subjectGroup = "english";
      courseName = `วิชาภาษาอังกฤษพื้นฐาน (${courseCode})`;
    } else {
      // Fallback values for invalid code to let Zod handle validation messages properly
      subjectGroup = "math";
      courseName = `วิชาพื้นฐาน (${courseCode})`;
    }

    return {
      semester: typeof g.semester === "string" ? parseInt(g.semester, 10) : g.semester,
      courseCode,
      credit: typeof g.credit === "string" ? parseFloat(g.credit) : g.credit,
      grade: typeof g.grade === "string" ? parseFloat(g.grade) : g.grade,
      subjectGroup,
      courseName,
    };
  });

  const processedInput = {
    ...rawInput,
    // "081-234-5678" is a valid number: compare and store the digits only
    phone: typeof rawInput.phone === "string" ? normalizePhoneNumber(rawInput.phone) : rawInput.phone,
    guardianPhone:
      typeof rawInput.guardianPhone === "string"
        ? normalizePhoneNumber(rawInput.guardianPhone)
        : rawInput.guardianPhone,
    gpax: typeof rawInput.gpax === "string" ? parseFloat(rawInput.gpax) : rawInput.gpax,
    announcementOrder:
      typeof rawInput.announcementOrder === "string"
        ? parseInt(rawInput.announcementOrder, 10)
        : rawInput.announcementOrder,
    grades: mappedGrades,
  };

  // 1. Validate Form Input with Zod
  const result = applicationFormSchema.safeParse(processedInput);
  if (!result.success) {
    const errorMsgs = result.error.issues.map((e) => e.message);
    return {
      success: false,
      error: "ข้อมูลไม่สมบูรณ์หรือรูปแบบผิดพลาด: " + errorMsgs.join(", "),
    };
  }

  const data = result.data;

  // Security check: Check session matches input national ID
  if (session.nationalId !== data.nationalId) {
    return {
      success: false,
      error: "ข้อมูลประจำตัวไม่ถูกต้อง เซสชันไม่ตรงกับเลขบัตรประชาชนที่ส่งมา",
    };
  }

  // 2. Perform GPA and Minimum Requirements Verification
  const gpaResult = calculateAndVerifyGpas(data.gpax, data.grades);
  if (!gpaResult.isEligible) {
    return {
      success: false,
      error: "คุณสมบัติไม่ผ่านเกณฑ์ขั้นต่ำ: " + gpaResult.errors.join(" | "),
      errors: gpaResult.errors,
    };
  }

  // An order already on a sent application is someone else's: say so plainly rather
  // than fail on the database constraint.
  if (await findSubmittedApplicationWithOrder(data.announcementOrder, data.nationalId)) {
    return { success: false, error: announcementOrderTakenMessage(data.announcementOrder) };
  }

  try {
    // 3. DB Transaction execution
    const updatedApplication = await db.transaction(async (tx) => {
      // Find if record already exists
      const existing = await tx.query.applications.findFirst({
        where: eq(applications.nationalId, data.nationalId),
      });

      let appId: number;

      if (existing) {
        // Prevent editing if the application is locked
        if (["ranked", "exported"].includes(existing.status)) {
          throw new Error("ใบสมัครถูกล็อกชั่วคราวแล้ว ไม่สามารถบันทึกแก้ไขข้อมูลได้");
        }

        appId = existing.id;

        // Determine next status: draft/rejected/approved -> submitted on save
        const nextStatus = (existing.status === "rejected" || existing.status === "draft" || existing.status === "approved") ? "submitted" : existing.status;

        // Update main application record
        await tx
          .update(applications)
          .set({
            status: nextStatus,
            title: data.title,
            firstName: data.firstName,
            lastName: data.lastName,
            announcementOrder: data.announcementOrder,
            // email is the recovery route: it only changes through changeRecoveryEmail
            phone: data.phone,
            guardianPhone: data.guardianPhone,
            addressNo: data.addressNo,
            addressMoo: data.addressMoo || null,
            addressSoi: data.addressSoi || null,
            addressRoad: data.addressRoad || null,
            addressSubdistrict: data.addressSubdistrict,
            addressDistrict: data.addressDistrict,
            addressProvince: data.addressProvince,
            addressZipcode: data.addressZipcode,
            schoolName: data.schoolName,
            schoolProvince: data.schoolProvince,
            gpax: gpaResult.gpax.toString(),
            mathGpa: gpaResult.mathGpa.toString(),
            scienceGpa: gpaResult.scienceGpa.toString(),
            englishGpa: gpaResult.englishGpa.toString(),
            submittedAt: (existing.status === "draft" || existing.status === "rejected" || existing.status === "approved") ? new Date() : undefined,
            rejectionReason: existing.status === "rejected" ? null : undefined,
            updatedAt: new Date(),
          })
          .where(eq(applications.id, appId));

        // Delete old grades
        await tx.delete(courseGrades).where(eq(courseGrades.applicationId, appId));
      } else {
        // Insert new application
        const [inserted] = await tx
          .insert(applications)
          .values({
            status: "submitted",
            nationalId: data.nationalId,
            title: data.title,
            firstName: data.firstName,
            lastName: data.lastName,
            announcementOrder: data.announcementOrder,
            phone: data.phone,
            guardianPhone: data.guardianPhone,
            addressNo: data.addressNo,
            addressMoo: data.addressMoo || null,
            addressSoi: data.addressSoi || null,
            addressRoad: data.addressRoad || null,
            addressSubdistrict: data.addressSubdistrict,
            addressDistrict: data.addressDistrict,
            addressProvince: data.addressProvince,
            addressZipcode: data.addressZipcode,
            schoolName: data.schoolName,
            schoolProvince: data.schoolProvince,
            gpax: gpaResult.gpax.toString(),
            mathGpa: gpaResult.mathGpa.toString(),
            scienceGpa: gpaResult.scienceGpa.toString(),
            englishGpa: gpaResult.englishGpa.toString(),
          })
          .returning();
        
        appId = inserted.id;
      }

      // Insert 15 course grades
      const gradeValues = data.grades.map((g) => ({
        applicationId: appId,
        subjectGroup: g.subjectGroup,
        semester: g.semester,
        courseCode: g.courseCode,
        courseName: g.courseName,
        credit: g.credit.toString(),
        grade: g.grade.toString(),
      }));

      await tx.insert(courseGrades).values(gradeValues);

      return appId;
    });

    return {
      success: true,
      applicationId: updatedApplication,
      message: "บันทึกและส่งข้อมูลใบสมัครเรียบร้อยแล้ว",
    };
  } catch (error: unknown) {
    const message = parseDatabaseError(error, "เกิดข้อผิดพลาดในการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง");
    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Retrieves the status detail of an application by National ID.
 * Anyone can look up the status; personal details are returned only to the logged-in owner.
 */
export async function getApplicationStatus(nationalId: string) {
  if (!validateThaiNationalId(nationalId)) {
    return {
      success: false,
      error: "เลขประจำตัวประชาชนไม่ถูกต้องตามรูปแบบของกระทรวงมหาดไทย",
    };
  }

  // Public, unauthenticated lookup — throttle per IP to deter bulk probing of
  // national IDs (lenient enough for real users).
  const ipAddress = await getClientIp();
  if (!checkInMemoryRateLimit(`status:${ipAddress}`, 30, 5 * 60 * 1000)) {
    return {
      success: false,
      error: "มีการตรวจสอบสถานะบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
    };
  }

  const app = await db.query.applications.findFirst({
    where: eq(applications.nationalId, nationalId),
    with: {
      attachments: true,
    },
  });

  if (!app) {
    return {
      success: false,
      error: "ไม่พบข้อมูลการสมัครของเลขประจำตัวประชาชนนี้ในระบบ",
    };
  }

  const publicStatus = {
    success: true,
    status: app.status,
    submittedAt: app.submittedAt?.toISOString() || app.createdAt.toISOString(),
    reviewedAt: app.reviewedAt?.toISOString() || null,
    rankedAt: app.rankedAt?.toISOString() || null,
  };

  const session = await getSession();
  if (session?.nationalId !== nationalId) {
    return { ...publicStatus, isOwner: false };
  }

  return {
    ...publicStatus,
    isOwner: true,
    firstName: app.firstName,
    lastName: app.lastName,
    title: app.title,
    announcementOrder: app.announcementOrder,
    schoolName: app.schoolName,
    schoolProvince: app.schoolProvince,
    rejectionReason: app.rejectionReason || null,
    gpax: app.gpax ? parseFloat(app.gpax) : null,
    mathGpa: app.mathGpa ? parseFloat(app.mathGpa) : null,
    scienceGpa: app.scienceGpa ? parseFloat(app.scienceGpa) : null,
    englishGpa: app.englishGpa ? parseFloat(app.englishGpa) : null,
    attachments: app.attachments.map((a) => ({
      id: a.id,
      documentType: a.documentType,
      originalName: a.originalName,
    })),
  };
}

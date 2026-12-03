"use server";

import { env } from "@/server/env";
import { setAdminSession, destroyAdminSession, getAdminSession } from "@/server/auth/admin-session";
import { db } from "@/db";
import { applications, attachments, courseGrades } from "@/db/schema";
import { and, eq, inArray, sql } from "drizzle-orm";
import { calculateWeightedAverage } from "@/features/ranking/grades";
import { revalidatePath } from "next/cache";
import fs from "fs/promises";
import path from "path";
import { sendRejectionEmail } from "@/server/utils/email";
import {
  applicantCorrectionSchema,
  firstIssueMessage,
  generateTemporaryPassword,
  gradeEditsSchema,
  recoveryEmailSchema,
} from "./validation";
import {
  getClientIp,
  consumeLoginAttempt,
  resetFailedAttempts,
  recordAuditLog,
  safeStrEqual,
  hashPassword,
} from "@/server/auth/security";
import { getErrorMessage } from "@/server/error-message";

const ADMIN_GLOBAL_ATTEMPT_KEY = "admin";

/**
 * Validates admin credentials and sets encrypted admin session cookie.
 * Artificially delays failure response to mitigate automated brute force timing attacks.
 */
export async function adminLoginAction(prevState: unknown, formData: FormData) {
  const username = formData.get("username") as string | null;
  const password = formData.get("password") as string | null;

  if (!username || !password) {
    return { success: false, error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" };
  }

  // Counted apart from applicants, who may share the office's IP
  const attemptKey = `admin@${await getClientIp()}`;

  let attempts: number;
  try {
    // Brute force protection: every try is counted before the password is checked, per IP
    // and across all IPs (a rotating-IP attacker hits the global limit instead)
    ({ attempts } = await consumeLoginAttempt([
      { key: attemptKey, limit: 5 },
      { key: ADMIN_GLOBAL_ATTEMPT_KEY, limit: 30 },
    ]));
  } catch (rateLimitError: unknown) {
    const errorMsg = rateLimitError instanceof Error ? rateLimitError.message : "เกิดข้อผิดพลาดในการตรวจสอบสิทธิ์";
    return { success: false, error: errorMsg };
  }

  // Constant-time comparison against secure environment variables.
  // Both checks always run (no short-circuit) to avoid leaking which field was wrong.
  const validUsername = safeStrEqual(username, env.ADMIN_USERNAME);
  const validPassword = safeStrEqual(password, env.ADMIN_PASSWORD);
  if (!validUsername || !validPassword) {
    await recordAuditLog(
      "LOGIN_FAILED",
      `พยายามเข้าสู่ระบบไม่สำเร็จด้วยชื่อผู้ใช้: ${username} (ครั้งที่ ${attempts})`
    );

    // Artificially delay to slow down password spraying
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { success: false, error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" };
  }

  await resetFailedAttempts(attemptKey);
  await resetFailedAttempts(ADMIN_GLOBAL_ATTEMPT_KEY);

  // Issue secure HTTP-Only admin session cookie
  await setAdminSession({ username, role: "admin" });

  await recordAuditLog("LOGIN_SUCCESS", `เจ้าหน้าที่เข้าสู่ระบบสำเร็จ (${username})`);

  return { success: true };
}

/**
 * Destroys current secure admin session cookie.
 */
export async function adminLogoutAction() {
  const session = await getAdminSession();
  if (session) {
    await recordAuditLog("LOGOUT", `เจ้าหน้าที่ออกจากระบบ (${session.username})`);
  }
  await destroyAdminSession();
  return { success: true };
}


const SESSION_EXPIRED_ERROR = "เซสชันผู้ดูแลระบบหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง";
const STALE_ERROR =
  "ใบสมัครนี้ถูกแก้ไขหลังจากที่คุณโหลดหน้านี้ (เช่น ผู้สมัครส่งใบสมัครใหม่) ระบบยังไม่ได้บันทึกอะไร กรุณาโหลดข้อมูลล่าสุดและตรวจอีกครั้ง";

type ActionFailure = { success: false; error: string; code?: "UNAUTHORIZED" | "CONFLICT" };

const unauthorized = (): ActionFailure => ({ success: false, error: SESSION_EXPIRED_ERROR, code: "UNAUTHORIZED" });
const conflict = (error = STALE_ERROR): ActionFailure => ({ success: false, error, code: "CONFLICT" });

/** Thrown inside a transaction to roll it back when the data on screen is out of date. */
class StaleDataError extends Error {}

/** Statuses staff may still change by hand; ranked/exported results are frozen. */
const EDITABLE_STATUSES = ["submitted", "approved", "rejected"] as const;

/**
 * A rejected application is open for the applicant to edit, and an open form would
 * overwrite a staff edit on its next autosave. Ending their sessions makes them log in
 * again, which loads the staff-edited copy from the server.
 */
const revokeIfApplicantEditing = sql`CASE WHEN ${applications.status} = 'rejected' THEN now() ELSE ${applications.sessionsRevokedAt} END`;

function parseVersion(value: unknown): Date | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * `updatedAt` equals the version the reviewer loaded. Compared at millisecond
 * precision: that is all a JS Date carries, while Postgres keeps microseconds.
 */
function isVersion(version: Date) {
  return sql`date_trunc('milliseconds', ${applications.updatedAt}) = ${version.toISOString()}::timestamptz`;
}

function isUniqueViolation(error: unknown): boolean {
  const cause = error instanceof Error ? (error.cause as { code?: string } | undefined) : undefined;
  return cause?.code === "23505" || (error as { code?: string } | null)?.code === "23505";
}

function maskNationalId(nationalId: string): string {
  return nationalId.length > 4 ? `${"x".repeat(nationalId.length - 4)}${nationalId.slice(-4)}` : nationalId;
}

function maskEmail(email: string | null): string {
  if (!email) return "-";
  const [user, domain] = email.split("@");
  return domain ? `${user.slice(0, 2)}***@${domain}` : "***";
}

function uploadDirectory(): string {
  return path.resolve(env.UPLOAD_ROOT);
}

/**
 * Interface for incoming course grade edits
 */
interface GradeEditInput {
  id: number;
  credit: string;
  grade: string;
  courseCode: string;
  courseName: string;
}

/**
 * Updates individual course grades and the subject GPAs computed from them within a SQL Transaction.
 * GPAX is left alone: it comes from the transcript and covers every subject.
 * `expectedUpdatedAt` is the version the reviewer edited; every grade on the screen
 * must still exist, otherwise nothing is saved and a conflict is reported.
 */
export async function updateApplicationGradesAction(
  applicationId: number,
  expectedUpdatedAt: string,
  gradeEdits: GradeEditInput[]
) {
  // 1. Authorize Admin Session
  const session = await getAdminSession();
  if (!session) return unauthorized();

  const version = parseVersion(expectedUpdatedAt);
  if (!version) return conflict();

  const parsed = gradeEditsSchema.safeParse(gradeEdits);
  if (!parsed.success) {
    return { success: false as const, error: firstIssueMessage(parsed.error, "ข้อมูลผลการเรียนไม่ถูกต้อง") };
  }
  const edits = parsed.data;
  if (new Set(edits.map((e) => e.id)).size !== edits.length) {
    return { success: false as const, error: "ข้อมูลผลการเรียนซ้ำกัน กรุณาโหลดหน้าใหม่" };
  }

  try {
    const now = new Date();
    // 2. Run inside transaction to ensure atomicity
    const gpas = await db.transaction(async (tx) => {
      // Claim the version first: this also locks the row against a concurrent resubmission.
      const claimed = await tx
        .update(applications)
        .set({ updatedAt: now, sessionsRevokedAt: revokeIfApplicantEditing })
        .where(
          and(
            eq(applications.id, applicationId),
            inArray(applications.status, [...EDITABLE_STATUSES]),
            isVersion(version)
          )
        )
        .returning({ id: applications.id });
      if (claimed.length === 0) throw new StaleDataError();

      // A. Update individual course grade items; each must hit exactly the row on screen
      for (const edit of edits) {
        const updated = await tx
          .update(courseGrades)
          .set({
            credit: edit.credit.toFixed(2),
            grade: edit.grade.toFixed(2),
            courseCode: edit.courseCode,
            courseName: edit.courseName,
            updatedAt: now,
          })
          .where(and(eq(courseGrades.id, edit.id), eq(courseGrades.applicationId, applicationId)))
          .returning({ id: courseGrades.id });
        if (updated.length !== 1) throw new StaleDataError();
      }

      const grades = await tx.query.courseGrades.findMany({
        where: eq(courseGrades.applicationId, applicationId),
      });
      // Staff must have seen every grade the GPAs are computed from
      if (grades.length !== edits.length) throw new StaleDataError();

      const average = (subjectGroup: string) =>
        calculateWeightedAverage(
          grades
            .filter((g) => g.subjectGroup === subjectGroup)
            .map((g) => ({ grade: parseFloat(g.grade), credit: parseFloat(g.credit) }))
        ).toFixed(2);
      const computed = {
        mathGpa: average("math"),
        scienceGpa: average("science"),
        englishGpa: average("english"),
      };

      // B. Update computed cumulative GPA averages in applications table
      await tx
        .update(applications)
        .set({
          ...computed,
          updatedAt: now,
        })
        .where(eq(applications.id, applicationId));

      return computed;
    });

    // 3. Record Audit Log for grade update
    await recordAuditLog(
      "UPDATE_GRADES",
      `แก้ไขคะแนน/ผลการเรียนของใบสมัคร ID: ${applicationId}. คณิต: ${gpas.mathGpa}, วิทย์: ${gpas.scienceGpa}, อังกฤษ: ${gpas.englishGpa}`
    );

    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true as const, updatedAt: now.toISOString() };
  } catch (error: unknown) {
    if (error instanceof StaleDataError) return conflict();
    console.error("Error updating application grades:", error);
    if (error instanceof RangeError) {
      return { success: false as const, error: "เกรดต้องอยู่ระหว่าง 0.00–4.00 และหน่วยกิตต้องมากกว่า 0" };
    }
    const errorMsg = getErrorMessage(error, "เกิดข้อผิดพลาดในการบันทึกคะแนน");
    return { success: false as const, error: errorMsg };
  }
}

/**
 * Approves applicant application.
 * Changes status to 'approved' and stamps reviewedAt.
 * `seen` is the version on the reviewer's screen: the update only happens if the
 * row still has that version, status and set of attachments (checked atomically).
 */
export async function approveApplicationAction(
  applicationId: number,
  seen: { updatedAt: string; status: string; attachmentIds: number[] }
) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  const version = parseVersion(seen.updatedAt);
  if (!version || !Array.isArray(seen.attachmentIds) || !seen.attachmentIds.every(Number.isInteger)) {
    return conflict();
  }
  // A rejected application is the applicant's work in progress (autosaved): approve only what was submitted.
  if (seen.status !== "submitted") {
    return { success: false as const, error: "อนุมัติได้เฉพาะใบสมัครที่ส่งแล้ว กรุณารีเฟรชหน้าเพื่อดูสถานะล่าสุด" };
  }
  const attachmentIds = `{${[...new Set(seen.attachmentIds)].sort((a, b) => a - b).join(",")}}`;

  try {
    const now = new Date();
    const updated = await db
      .update(applications)
      .set({
        status: "approved",
        rejectionReason: null, // Clear any previous rejection reason
        reviewedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(applications.id, applicationId),
          eq(applications.status, seen.status),
          isVersion(version),
          sql`coalesce((select array_agg(att.id order by att.id) from attachments att where att.application_id = ${applicationId}), '{}'::int[]) = ${attachmentIds}::int[]`
        )
      )
      .returning({ id: applications.id });
    if (updated.length === 0) {
      return conflict(
        "ใบสมัครนี้มีการเปลี่ยนแปลง (ข้อมูล สถานะ หรือไฟล์แนบ) หลังจากที่คุณโหลดหน้านี้ ระบบยังไม่ได้อนุมัติ กรุณาโหลดข้อมูลล่าสุดและตรวจอีกครั้ง"
      );
    }

    // Record Audit Log
    await recordAuditLog(
      "APPROVE_APPLICATION",
      `อนุมัติใบสมัคร ID: ${applicationId} สำเร็จ`
    );

    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true as const, updatedAt: now.toISOString() };
  } catch (error: unknown) {
    console.error("Error approving application:", error);
    const errorMsg = getErrorMessage(error, "เกิดข้อผิดพลาดในการอนุมัติใบสมัคร");
    return { success: false as const, error: errorMsg };
  }
}

type EmailOutcome = "sent" | "failed" | "no_email";

/** Emails the rejection reason; a failure is reported, never thrown. */
async function notifyRejection(app: {
  email: string | null;
  title: string | null;
  firstName: string;
  lastName: string;
}, reason: string): Promise<EmailOutcome> {
  if (!app.email) return "no_email";
  const name = `${app.title ?? ""}${app.firstName} ${app.lastName}`.trim();
  return (await sendRejectionEmail(app.email, name, reason)) ? "sent" : "failed";
}

const EMAIL_OUTCOME_TEXT: Record<EmailOutcome, string> = {
  sent: "ส่งอีเมลแจ้งผู้สมัครแล้ว",
  failed: "ส่งอีเมลแจ้งผู้สมัครไม่สำเร็จ",
  no_email: "ผู้สมัครไม่มีอีเมล",
};

/**
 * Rejects applicant application for correction.
 * Sets status to 'rejected', stamps reviewedAt, attaches rejectionReason and
 * emails the reason to the applicant (an email failure doesn't undo the rejection).
 */
export async function rejectApplicationAction(applicationId: number, reason: string) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  const trimmedReason = typeof reason === "string" ? reason.trim() : "";
  if (!trimmedReason) {
    return { success: false as const, error: "กรุณาระบุเหตุผลการส่งกลับแก้ไข" };
  }
  if (trimmedReason.length > 2000) {
    return { success: false as const, error: "เหตุผลยาวเกินไป (ไม่เกิน 2,000 ตัวอักษร)" };
  }

  try {
    const now = new Date();
    const updated = await db
      .update(applications)
      .set({
        status: "rejected",
        rejectionReason: trimmedReason,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(and(eq(applications.id, applicationId), inArray(applications.status, ["submitted", "approved"])))
      .returning({
        email: applications.email,
        title: applications.title,
        firstName: applications.firstName,
        lastName: applications.lastName,
      });
    if (updated.length === 0) {
      return { success: false as const, error: "ส่งกลับแก้ไขได้เฉพาะใบสมัครที่ส่งแล้วหรืออนุมัติแล้ว" };
    }

    const emailOutcome = await notifyRejection(updated[0], trimmedReason);

    // Record Audit Log
    await recordAuditLog(
      "REJECT_APPLICATION",
      `ส่งใบสมัคร ID: ${applicationId} กลับไปแก้ไขด้วยเหตุผล: ${trimmedReason} (${EMAIL_OUTCOME_TEXT[emailOutcome]})`
    );

    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true as const, updatedAt: now.toISOString(), emailOutcome };
  } catch (error: unknown) {
    console.error("Error rejecting application:", error);
    const errorMsg = getErrorMessage(error, "เกิดข้อผิดพลาดในการปฏิเสธใบสมัคร");
    return { success: false as const, error: errorMsg };
  }
}

/**
 * Corrects name, GPAX and announcement order on the reviewer's screen version.
 * Uses the applicant form's validation rules; GPAX is rounded half-up to 2 decimals.
 */
export async function correctApplicantInfoAction(
  applicationId: number,
  expectedUpdatedAt: string,
  input: { title: string; firstName: string; lastName: string; announcementOrder: number; gpax: number }
) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  const version = parseVersion(expectedUpdatedAt);
  if (!version) return conflict();

  const parsed = applicantCorrectionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: firstIssueMessage(parsed.error, "ข้อมูลไม่ถูกต้อง: ลำดับประกาศต้องเป็นจำนวนเต็มบวก และ GPAX ต้องอยู่ระหว่าง 0.00–4.00"),
    };
  }
  const next = parsed.data;

  try {
    const before = await db.query.applications.findFirst({
      where: eq(applications.id, applicationId),
      columns: { title: true, firstName: true, lastName: true, announcementOrder: true, gpax: true, status: true },
    });
    if (!before) return { success: false as const, error: "ไม่พบใบสมัคร" };
    if (!(EDITABLE_STATUSES as readonly string[]).includes(before.status)) {
      return { success: false as const, error: "แก้ไขได้เฉพาะใบสมัครที่ส่งแล้ว อนุมัติแล้ว หรือส่งกลับแก้ไข (ยังไม่จัดอันดับ)" };
    }

    const now = new Date();
    const updated = await db
      .update(applications)
      .set({ ...next, updatedAt: now, sessionsRevokedAt: revokeIfApplicantEditing })
      .where(
        and(
          eq(applications.id, applicationId),
          inArray(applications.status, [...EDITABLE_STATUSES]),
          isVersion(version)
        )
      )
      .returning({ id: applications.id });
    if (updated.length === 0) return conflict();

    const changes: string[] = [];
    const beforeName = `${before.title ?? ""}${before.firstName} ${before.lastName}`;
    const afterName = `${next.title}${next.firstName} ${next.lastName}`;
    if (beforeName !== afterName) changes.push(`ชื่อ: ${beforeName} → ${afterName}`);
    if (before.gpax !== next.gpax) changes.push(`GPAX: ${before.gpax ?? "-"} → ${next.gpax}`);
    if (before.announcementOrder !== next.announcementOrder) {
      changes.push(`ลำดับประกาศ: ${before.announcementOrder ?? "-"} → ${next.announcementOrder}`);
    }
    await recordAuditLog(
      "CORRECT_APPLICANT_INFO",
      `แก้ไขข้อมูลผู้สมัคร ID: ${applicationId}. ${changes.length ? changes.join(", ") : "ไม่มีการเปลี่ยนแปลงค่า"}`
    );

    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true as const, updatedAt: now.toISOString() };
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return { success: false as const, error: `ลำดับประกาศ ${next.announcementOrder} ถูกใช้โดยใบสมัครอื่นแล้ว` };
    }
    console.error("Error correcting applicant info:", error);
    return { success: false as const, error: getErrorMessage(error, "เกิดข้อผิดพลาดในการแก้ไขข้อมูลผู้สมัคร") };
  }
}

/** Changes the email used for PIN password recovery (and rejection notices). */
export async function updateRecoveryEmailAction(applicationId: number, email: string) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  const parsed = recoveryEmailSchema.safeParse(email);
  if (!parsed.success) return { success: false as const, error: firstIssueMessage(parsed.error) };

  try {
    const before = await db.query.applications.findFirst({
      where: eq(applications.id, applicationId),
      columns: { email: true },
    });
    if (!before) return { success: false as const, error: "ไม่พบใบสมัคร" };

    // Contact details aren't part of the reviewed content, so the version stays the same
    await db
      .update(applications)
      .set({ email: parsed.data, resetPin: null, resetPinExpiresAt: null })
      .where(eq(applications.id, applicationId));

    await recordAuditLog(
      "UPDATE_RECOVERY_EMAIL",
      `เปลี่ยนอีเมลกู้คืนบัญชีของใบสมัคร ID: ${applicationId} จาก ${maskEmail(before.email)} เป็น ${maskEmail(parsed.data)}`
    );
    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true as const };
  } catch (error: unknown) {
    console.error("Error updating recovery email:", error);
    return { success: false as const, error: getErrorMessage(error, "เกิดข้อผิดพลาดในการเปลี่ยนอีเมล") };
  }
}

/**
 * Sets a random temporary password and returns it once for staff to pass on.
 * Changing the hash signs the applicant out everywhere; any pending reset PIN is voided.
 */
export async function resetApplicantPasswordAction(applicationId: number) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  try {
    const temporaryPassword = generateTemporaryPassword();
    const updated = await db
      .update(applications)
      .set({ passwordHash: await hashPassword(temporaryPassword), resetPin: null, resetPinExpiresAt: null })
      .where(eq(applications.id, applicationId))
      .returning({ id: applications.id });
    if (updated.length === 0) return { success: false as const, error: "ไม่พบใบสมัคร" };

    await recordAuditLog("RESET_APPLICANT_PASSWORD", `ตั้งรหัสผ่านชั่วคราวให้ใบสมัคร ID: ${applicationId}`);
    return { success: true as const, temporaryPassword };
  } catch (error: unknown) {
    console.error("Error resetting applicant password:", error);
    return { success: false as const, error: getErrorMessage(error, "เกิดข้อผิดพลาดในการรีเซ็ตรหัสผ่าน") };
  }
}

const RELEASED_ORDER_REASON =
  "เจ้าหน้าที่ได้ล้างลำดับประกาศผลสอบรอบแรกออกจากใบสมัครนี้ กรุณากรอกลำดับประกาศที่ถูกต้องของคุณแล้วส่งใบสมัครอีกครั้ง";

/**
 * Clears the announcement order so its rightful owner can use it.
 * A submitted/approved application is sent back for correction, since it can't
 * be ranked without an order.
 */
export async function releaseAnnouncementOrderAction(applicationId: number) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  try {
    const app = await db.query.applications.findFirst({
      where: eq(applications.id, applicationId),
      columns: { status: true, announcementOrder: true, email: true, title: true, firstName: true, lastName: true },
    });
    if (!app) return { success: false as const, error: "ไม่พบใบสมัคร" };
    if (app.announcementOrder === null) return { success: false as const, error: "ใบสมัครนี้ไม่มีลำดับประกาศ" };
    if (app.status === "ranked" || app.status === "exported") {
      return { success: false as const, error: "ใบสมัครที่จัดอันดับหรือส่งออกแล้วไม่สามารถล้างลำดับประกาศได้" };
    }

    const sendBack = app.status === "submitted" || app.status === "approved";
    const now = new Date();
    const updated = await db
      .update(applications)
      .set({
        announcementOrder: null,
        updatedAt: now,
        // An open form would write the order straight back: end the applicant's sessions.
        sessionsRevokedAt: now,
        ...(sendBack ? { status: "rejected" as const, rejectionReason: RELEASED_ORDER_REASON, reviewedAt: now } : {}),
      })
      .where(
        and(
          eq(applications.id, applicationId),
          eq(applications.status, app.status),
          eq(applications.announcementOrder, app.announcementOrder)
        )
      )
      .returning({ id: applications.id });
    if (updated.length === 0) return conflict();

    const emailOutcome = sendBack ? await notifyRejection(app, RELEASED_ORDER_REASON) : null;
    await recordAuditLog(
      "RELEASE_ANNOUNCEMENT_ORDER",
      `ล้างลำดับประกาศ ${app.announcementOrder} ออกจากใบสมัคร ID: ${applicationId}` +
        (sendBack ? ` และส่งกลับแก้ไข (${EMAIL_OUTCOME_TEXT[emailOutcome!]})` : "")
    );

    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true as const, updatedAt: now.toISOString(), sentBack: sendBack, emailOutcome };
  } catch (error: unknown) {
    console.error("Error releasing announcement order:", error);
    return { success: false as const, error: getErrorMessage(error, "เกิดข้อผิดพลาดในการล้างลำดับประกาศ") };
  }
}

/**
 * Permanently deletes a mistaken draft/rejected application with its grades,
 * attachment records and uploaded files. Staff must retype the national ID.
 */
export async function deleteApplicationAction(applicationId: number, confirmNationalId: string) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  try {
    const app = await db.query.applications.findFirst({
      where: eq(applications.id, applicationId),
      columns: { nationalId: true, status: true },
    });
    if (!app) return { success: false as const, error: "ไม่พบใบสมัคร" };
    if (typeof confirmNationalId !== "string" || confirmNationalId.trim() !== app.nationalId) {
      return { success: false as const, error: "เลขประจำตัวประชาชนที่ยืนยันไม่ตรงกับใบสมัคร" };
    }
    if (app.status !== "draft" && app.status !== "rejected") {
      return { success: false as const, error: "ลบได้เฉพาะใบสมัครสถานะแบบร่างหรือส่งกลับแก้ไขเท่านั้น" };
    }

    const files = await db.transaction(async (tx) => {
      const stored = await tx
        .select({ storedName: attachments.storedName })
        .from(attachments)
        .where(eq(attachments.applicationId, applicationId));
      // Grades and attachment rows go with it (ON DELETE CASCADE)
      const deleted = await tx
        .delete(applications)
        .where(and(eq(applications.id, applicationId), inArray(applications.status, ["draft", "rejected"])))
        .returning({ id: applications.id });
      if (deleted.length === 0) throw new StaleDataError();
      return stored;
    });

    const uploadDir = uploadDirectory();
    let missingFiles = 0;
    for (const file of files) {
      const filePath = path.resolve(uploadDir, file.storedName);
      if (!filePath.startsWith(uploadDir + path.sep)) continue;
      try {
        await fs.unlink(filePath);
      } catch {
        missingFiles++;
      }
    }

    await recordAuditLog(
      "DELETE_APPLICATION",
      `ลบใบสมัคร ID: ${applicationId} (เลขประจำตัวประชาชน ${maskNationalId(app.nationalId)}, สถานะ ${app.status}) พร้อมไฟล์แนบ ${files.length} ไฟล์` +
        (missingFiles ? ` (ไม่พบไฟล์บนดิสก์ ${missingFiles} ไฟล์)` : "")
    );

    revalidatePath("/admin/review");
    return { success: true as const };
  } catch (error: unknown) {
    if (error instanceof StaleDataError) return conflict("สถานะใบสมัครเปลี่ยนไปแล้ว ระบบยังไม่ได้ลบ กรุณาโหลดข้อมูลล่าสุด");
    console.error("Error deleting application:", error);
    return { success: false as const, error: getErrorMessage(error, "เกิดข้อผิดพลาดในการลบใบสมัคร") };
  }
}

/**
 * One applicant's data as JSON (application, grades, attachment list) for a
 * PDPA data-access request. Secrets (password hash, reset PIN) are left out.
 */
export async function exportApplicantDataAction(applicationId: number) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  try {
    const app = await db.query.applications.findFirst({
      where: eq(applications.id, applicationId),
      columns: { passwordHash: false, resetPin: false, resetPinExpiresAt: false },
      with: {
        grades: {
          columns: { applicationId: false },
          orderBy: (g, { asc }) => [asc(g.semester), asc(g.id)],
        },
        attachments: {
          columns: { applicationId: false, storedName: false },
        },
      },
    });
    if (!app) return { success: false as const, error: "ไม่พบใบสมัคร" };

    await recordAuditLog("EXPORT_APPLICANT_DATA", `ส่งออกข้อมูลส่วนบุคคลของใบสมัคร ID: ${applicationId} (JSON)`);

    const { grades, attachments: files, ...application } = app;
    const json = JSON.stringify(
      { exportedAt: new Date().toISOString(), application, grades, attachments: files },
      null,
      2
    );
    return { success: true as const, fileName: `applicant-${applicationId}.json`, json };
  } catch (error: unknown) {
    console.error("Error exporting applicant data:", error);
    return { success: false as const, error: getErrorMessage(error, "เกิดข้อผิดพลาดในการส่งออกข้อมูล") };
  }
}

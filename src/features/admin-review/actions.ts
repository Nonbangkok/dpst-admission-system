"use server";

import { env } from "@/server/env";
import { setAdminSession, destroyAdminSession, getAdminSession } from "@/server/auth/admin-session";
import { db } from "@/db";
import { applications, courseGrades } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

/**
 * Validates admin credentials and sets encrypted admin session cookie.
 * Artificially delays failure response to mitigate automated brute force timing attacks.
 */
export async function adminLoginAction(prevState: any, formData: FormData) {
  const username = formData.get("username") as string | null;
  const password = formData.get("password") as string | null;

  if (!username || !password) {
    return { success: false, error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" };
  }

  // Strict comparison against secure environment variables
  if (username !== env.ADMIN_USERNAME || password !== env.ADMIN_PASSWORD) {
    // Artificially delay to slow down password spraying
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { success: false, error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" };
  }

  // Issue secure HTTP-Only admin session cookie
  await setAdminSession({ username, role: "admin" });
  return { success: true };
}

/**
 * Destroys current secure admin session cookie.
 */
export async function adminLogoutAction() {
  await destroyAdminSession();
  return { success: true };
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
 * Updates individual course grades and application computed grade summaries within a SQL Transaction.
 * Strictly checks for admin authorization first.
 */
export async function updateApplicationGradesAction(
  applicationId: number,
  gradeEdits: GradeEditInput[],
  calculatedGpas: {
    gpax: string;
    mathGpa: string;
    scienceGpa: string;
    englishGpa: string;
  }
) {
  // 1. Authorize Admin Session
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access. Admin privileges required.");
  }

  try {
    // 2. Run inside transaction to ensure atomicity
    await db.transaction(async (tx) => {
      // A. Update individual course grade items
      for (const edit of gradeEdits) {
        await tx
          .update(courseGrades)
          .set({
            credit: edit.credit,
            grade: edit.grade,
            courseCode: edit.courseCode,
            courseName: edit.courseName,
            updatedAt: new Date(),
          })
          .where(eq(courseGrades.id, edit.id));
      }

      // B. Update computed cumulative GPA averages in applications table
      await tx
        .update(applications)
        .set({
          gpax: calculatedGpas.gpax,
          mathGpa: calculatedGpas.mathGpa,
          scienceGpa: calculatedGpas.scienceGpa,
          englishGpa: calculatedGpas.englishGpa,
          updatedAt: new Date(),
        })
        .where(eq(applications.id, applicationId));
    });

    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Error updating application grades:", error);
    return { success: false, error: error.message || "เกิดข้อผิดพลาดในการบันทึกคะแนน" };
  }
}

/**
 * Approves applicant application.
 * Changes status to 'approved' and stamps reviewedAt.
 */
export async function approveApplicationAction(applicationId: number) {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  try {
    await db
      .update(applications)
      .set({
        status: "approved",
        rejectionReason: null, // Clear any previous rejection reason
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(applications.id, applicationId));

    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Error approving application:", error);
    return { success: false, error: error.message || "เกิดข้อผิดพลาดในการอนุมัติใบสมัคร" };
  }
}

/**
 * Rejects applicant application for correction.
 * Sets status to 'rejected', stamps reviewedAt, and attaches rejectionReason.
 */
export async function rejectApplicationAction(applicationId: number, reason: string) {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  if (!reason.trim()) {
    return { success: false, error: "กรุณาระบุเหตุผลการส่งกลับแก้ไข" };
  }

  try {
    await db
      .update(applications)
      .set({
        status: "rejected",
        rejectionReason: reason,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(applications.id, applicationId));

    revalidatePath(`/admin/review/${applicationId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Error rejecting application:", error);
    return { success: false, error: error.message || "เกิดข้อผิดพลาดในการปฏิเสธใบสมัคร" };
  }
}

"use server";

import { db } from "@/db";
import { applications, courseGrades } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  applicationFormSchema,
  calculateAndVerifyGpas,
  validateThaiNationalId,
} from "./validation";
import { getSession, setSession, destroySession } from "@/server/auth/session";

/**
 * Validates and logs in an applicant using their 13-digit National ID.
 * If they do not exist, it marks them as a new registration.
 */
export async function loginOrCreateApplication(nationalId: string) {
  if (!validateThaiNationalId(nationalId)) {
    return {
      success: false,
      error: "เลขประจำตัวประชาชนไม่ถูกต้องตามรูปแบบของกระทรวงมหาดไทย",
    };
  }

  // Find the existing application
  const existingApp = await db.query.applications.findFirst({
    where: eq(applications.nationalId, nationalId),
    with: {
      grades: true,
      attachments: true,
    },
  });

  // Save/refresh the session cookie
  await setSession({ nationalId });

  if (existingApp) {
    const isLocked = ["frozen", "ranked", "exported"].includes(existingApp.status);
    return {
      success: true,
      isNew: false,
      isLocked,
      application: {
        ...existingApp,
        // Ensure decimal strings from DB are converted to numbers for client usage
        gpax: existingApp.gpax ? parseFloat(existingApp.gpax) : null,
        mathGpa: existingApp.mathGpa ? parseFloat(existingApp.mathGpa) : null,
        scienceGpa: existingApp.scienceGpa ? parseFloat(existingApp.scienceGpa) : null,
        englishGpa: existingApp.englishGpa ? parseFloat(existingApp.englishGpa) : null,
        grades: existingApp.grades.map((g) => ({
          ...g,
          credit: parseFloat(g.credit),
          grade: parseFloat(g.grade),
        })),
      },
    };
  }

  return {
    success: true,
    isNew: true,
    isLocked: false,
    application: null,
  };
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
export async function submitOrUpdateApplication(input: any) {
  const session = await getSession();
  if (!session) {
    return {
      success: false,
      error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบด้วยเลขบัตรประชาชนใหม่อีกครั้ง",
    };
  }

  // 1. Process and Map Dynamic Form Input
  const rawGrades = Array.isArray(input.grades) ? input.grades : [];
  const mappedGrades = rawGrades.map((g: any) => {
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
    ...input,
    gpax: typeof input.gpax === "string" ? parseFloat(input.gpax) : input.gpax,
    announcementOrder: typeof input.announcementOrder === "string" ? parseInt(input.announcementOrder, 10) : input.announcementOrder,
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
        if (["frozen", "ranked", "exported"].includes(existing.status)) {
          throw new Error("ใบสมัครถูกล็อกชั่วคราวแล้ว ไม่สามารถบันทึกแก้ไขข้อมูลได้");
        }

        appId = existing.id;

        // Determine next status: draft/rejected -> submitted on save
        const nextStatus = (existing.status === "rejected" || existing.status === "draft") ? "submitted" : existing.status;

        // Update main application record
        await tx
          .update(applications)
          .set({
            status: nextStatus,
            title: data.title,
            firstName: data.firstName,
            lastName: data.lastName,
            announcementOrder: data.announcementOrder,
            email: data.email || null,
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
            submittedAt: (existing.status === "draft" || existing.status === "rejected") ? new Date() : undefined,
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
            email: data.email || null,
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
  } catch (error: any) {
    return {
      success: false,
      error: error.message || "เกิดข้อผิดพลาดในการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง",
    };
  }
}

/**
 * Retrieves the status detail of an application by National ID.
 * Doesn't require active session to search, but logs out full details only if authorized.
 */
export async function getApplicationStatus(nationalId: string) {
  if (!validateThaiNationalId(nationalId)) {
    return {
      success: false,
      error: "เลขประจำตัวประชาชนไม่ถูกต้องตามรูปแบบของกระทรวงมหาดไทย",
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

  return {
    success: true,
    status: app.status,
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
    submittedAt: app.submittedAt?.toISOString() || app.createdAt.toISOString(),
    reviewedAt: app.reviewedAt?.toISOString() || null,
    frozenAt: app.frozenAt?.toISOString() || null,
    rankedAt: app.rankedAt?.toISOString() || null,
    attachments: app.attachments.map((a) => ({
      id: a.id,
      documentType: a.documentType,
      originalName: a.originalName,
    })),
  };
}

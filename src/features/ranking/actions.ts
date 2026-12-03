"use server";

import ExcelJS from "exceljs";
import { db } from "@/db";
import { applications, examScores, courseGrades } from "@/db/schema";
import { and, asc, count, eq, inArray, isNull } from "drizzle-orm";
import { getAcademicYear, getSystemSettings, saveSystemSettings } from "@/lib/system-settings";
import { getRegistrationOpenAt, isDeadlinePassed, summarizeRegistration } from "@/lib/registration-window";
import { rankApplicants, ApplicantForRanking } from "@/features/ranking/ranking";
import type { RankedApplicantRecord } from "@/features/ranking/types";
import { getAdminSession } from "@/server/auth/admin-session";
import { revalidatePath } from "next/cache";
import { recordAuditLog } from "@/server/auth/security";
import { getErrorMessage } from "@/server/error-message";
import { escapeExcelFormula } from "./utils";

/** Revalidates every page that shows whether registration is open. */
function revalidateRegistrationPages() {
  revalidatePath("/");
  revalidatePath("/admission");
  revalidatePath("/apply");
  revalidatePath("/status");
  revalidatePath("/admin");
  revalidatePath("/admin/workflow");
  revalidatePath("/admin/settings");
}

/** Parses an ISO date-time from the admin forms. Empty means "not set". */
function parseDateInput(value: string | null | undefined): { ok: true; iso: string | null } | { ok: false } {
  if (!value || !value.trim()) return { ok: true, iso: null };
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? { ok: false } : { ok: true, iso: date.toISOString() };
}

/**
 * Closes (locks) or reopens registration.
 * Reopening after the deadline needs a new deadline, otherwise registration would stay closed.
 */
export async function setRegistrationClosedAction(closed: boolean, newDeadlineIso: string | null = null) {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  const settings = getSystemSettings();
  if (closed) {
    settings.isRegistrationClosed = true;
  } else {
    const parsed = parseDateInput(newDeadlineIso);
    if (!parsed.ok) {
      return { success: false, error: "รูปแบบวันปิดรับสมัครใหม่ไม่ถูกต้อง" };
    }
    if (parsed.iso) {
      if (new Date(parsed.iso).getTime() <= Date.now()) {
        return { success: false, needsNewDeadline: true, error: "วันปิดรับสมัครใหม่ต้องเป็นเวลาในอนาคต" };
      }
      const openAt = getRegistrationOpenAt(settings);
      if (openAt && new Date(parsed.iso).getTime() <= new Date(openAt).getTime()) {
        return { success: false, needsNewDeadline: true, error: "วันปิดรับสมัครใหม่ต้องอยู่หลังวันเปิดรับสมัคร" };
      }
      settings.registrationCloseAt = parsed.iso;
    } else if (isDeadlinePassed(settings)) {
      return {
        success: false,
        needsNewDeadline: true,
        error:
          "วันปิดรับสมัครผ่านไปแล้ว หากเปิดระบบโดยไม่เลื่อนวันปิดรับสมัคร ระบบจะยังปิดรับสมัครอยู่ กรุณากำหนดวันปิดรับสมัครใหม่ก่อนเปิดระบบอีกครั้ง",
      };
    }
    settings.isRegistrationClosed = false;
  }
  saveSystemSettings(settings);

  const registration = summarizeRegistration(settings);
  await recordAuditLog(
    "TOGGLE_REGISTRATION",
    closed
      ? "เจ้าหน้าที่ทำการปิดการรับสมัครระบบ"
      : `เจ้าหน้าที่ทำการเปิดการรับสมัครระบบ${newDeadlineIso ? ` และเลื่อนวันปิดรับสมัครเป็น ${settings.registrationCloseAt}` : ""}`
  );

  revalidateRegistrationPages();

  return { success: true, settings, registration };
}

/**
 * Sets (or clears) the opening date and the deadline of registration.
 * Values should be UTC ISO strings, or null/"" to clear.
 */
export async function updateRegistrationScheduleAction(openAtIso: string | null, closeAtIso: string | null) {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  const openAt = parseDateInput(openAtIso);
  const closeAt = parseDateInput(closeAtIso);
  if (!openAt.ok || !closeAt.ok) {
    return { success: false, error: "รูปแบบวันที่ไม่ถูกต้อง" };
  }
  if (openAt.iso && closeAt.iso && new Date(openAt.iso).getTime() >= new Date(closeAt.iso).getTime()) {
    return { success: false, error: "วันเปิดรับสมัครต้องอยู่ก่อนวันปิดรับสมัคร" };
  }

  const settings = getSystemSettings();
  settings.registrationOpenAt = openAt.iso;
  settings.registrationCloseAt = closeAt.iso;
  saveSystemSettings(settings);

  await recordAuditLog(
    "UPDATE_DEADLINE",
    `ตั้งวันเปิดรับสมัครเป็น ${openAt.iso ?? "(ไม่กำหนด)"} และวันปิดรับสมัครเป็น ${closeAt.iso ?? "(ไม่กำหนด)"}`
  );

  revalidateRegistrationPages();

  return {
    success: true,
    registrationOpenAt: openAt.iso,
    registrationCloseAt: closeAt.iso,
    registration: summarizeRegistration(settings),
  };
}

/** Sets the Buddhist-era academic year shown on public pages and the application form. */
export async function updateAcademicYearAction(year: number) {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  if (!Number.isInteger(year) || year < 2560 || year > 2700) {
    return { success: false, error: "ปีการศึกษาต้องเป็นปี พ.ศ. 4 หลัก เช่น 2569" };
  }

  const settings = getSystemSettings();
  settings.academicYear = year;
  saveSystemSettings(settings);

  await recordAuditLog("UPDATE_ACADEMIC_YEAR", `ตั้งปีการศึกษาเป็น ${year}`);

  // The year is read in the root layout, so every page needs to be rendered again
  revalidatePath("/", "layout");

  return { success: true, academicYear: year };
}

export interface RankingChecklist {
  /** Submitted applications nobody has approved or sent back yet. */
  unreviewedCount: number;
  /** Approved (or ranked) applicants with no imported exam score: they would be ranked with 0. */
  missingScoreCount: number;
  missingScoreSamples: string[];
  /** Approved after the last ranking run: not in the ranking until it is run again. */
  approvedNotRankedCount: number;
}

async function loadRankingChecklist(): Promise<RankingChecklist> {
  const [unreviewed] = await db
    .select({ value: count() })
    .from(applications)
    .where(eq(applications.status, "submitted"));

  const [approvedNotRanked] = await db
    .select({ value: count() })
    .from(applications)
    .where(eq(applications.status, "approved"));

  const missing = await db
    .select({
      firstName: applications.firstName,
      lastName: applications.lastName,
      announcementOrder: applications.announcementOrder,
    })
    .from(applications)
    .leftJoin(examScores, eq(applications.announcementOrder, examScores.announcementOrder))
    .where(and(inArray(applications.status, ["approved", "ranked", "exported"]), isNull(examScores.id)))
    .orderBy(asc(applications.announcementOrder));

  return {
    unreviewedCount: Number(unreviewed?.value ?? 0),
    missingScoreCount: missing.length,
    missingScoreSamples: missing
      .slice(0, 10)
      .map((app) => `${app.firstName} ${app.lastName} (ลำดับประกาศ ${app.announcementOrder ?? "ไม่ระบุ"})`),
    approvedNotRankedCount: Number(approvedNotRanked?.value ?? 0),
  };
}

/** Problems to look at before running the ranking. */
export async function getRankingChecklistAction(): Promise<RankingChecklist> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }
  return loadRankingChecklist();
}

/**
 * Runs the ranking engine. Calculates rankings and updates status to "ranked".
 * Exported applications are ranked again too (back to "ranked"), so corrected scores can be re-ranked.
 * If the checklist finds problems, nothing is changed until the admin confirms with `confirmWarnings`.
 */
export async function runRankingAction(options: { confirmWarnings?: boolean } = {}) {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  const settings = getSystemSettings();
  if (!settings.isRegistrationClosed) {
    return { success: false, error: "กรุณาปิดการรับสมัครก่อนดำเนินการจัดอันดับ" };
  }

  try {
    // 1. Fetch all approved (or already ranked/exported, if rerunning) applications
    const eligibleApps = await db
      .select({
        id: applications.id,
        firstName: applications.firstName,
        lastName: applications.lastName,
        announcementOrder: applications.announcementOrder,
        mathGpa: applications.mathGpa,
        scienceGpa: applications.scienceGpa,
        englishGpa: applications.englishGpa,
        gpax: applications.gpax,
        examMathScore: examScores.mathScore,
        examScienceScore: examScores.scienceScore,
      })
      .from(applications)
      .leftJoin(examScores, eq(applications.announcementOrder, examScores.announcementOrder))
      .where(
        inArray(applications.status, ["approved", "ranked", "exported"])
      );

    if (eligibleApps.length === 0) {
      return { success: false, error: "ไม่พบใบสมัครที่สามารถจัดอันดับได้ (ต้องผ่านการอนุมัติหลักฐานก่อน)" };
    }

    const checklist = await loadRankingChecklist();
    if (!options.confirmWarnings && (checklist.unreviewedCount > 0 || checklist.missingScoreCount > 0)) {
      return {
        success: false,
        needsConfirmation: true,
        checklist,
        error: "พบรายการที่ควรตรวจสอบก่อนจัดอันดับ กรุณายืนยันเพื่อดำเนินการต่อ",
      };
    }

    // Fetch all course grades for these applicants to compute the correct weighted math+science GPA
    const ids = eligibleApps.map((app) => app.id);
    const allGrades = ids.length > 0
      ? await db
          .select({
            applicationId: courseGrades.applicationId,
            subjectGroup: courseGrades.subjectGroup,
            credit: courseGrades.credit,
            grade: courseGrades.grade,
          })
          .from(courseGrades)
          .where(inArray(courseGrades.applicationId, ids))
      : [];

    const gradesByApp = new Map<number, typeof allGrades>();
    allGrades.forEach((g) => {
      const list = gradesByApp.get(g.applicationId) || [];
      list.push(g);
      gradesByApp.set(g.applicationId, list);
    });

    const mathSciGpaMap = new Map<number, number>();
    ids.forEach((appId) => {
      const appGrades = gradesByApp.get(appId) || [];
      const mathSciEntries = appGrades.filter(
        (g) => g.subjectGroup === "math" || g.subjectGroup === "science"
      );
      let weightedSum = 0;
      let totalCredits = 0;
      mathSciEntries.forEach((g) => {
        const crVal = parseFloat(g.credit?.toString() || "0");
        const grVal = parseFloat(g.grade?.toString() || "0");
        weightedSum += crVal * grVal;
        totalCredits += crVal;
      });
      const mathSciGpa = totalCredits > 0
        ? Math.round((weightedSum / totalCredits + Number.EPSILON) * 100) / 100
        : 0;
      mathSciGpaMap.set(appId, mathSciGpa);
    });

    // 2. Map to format required by the ranking engine
    const candidates: ApplicantForRanking[] = eligibleApps.map((app) => ({
      id: app.id,
      firstName: app.firstName,
      lastName: app.lastName,
      announcementOrder: app.announcementOrder ?? 0,
      mathGpa: parseFloat(app.mathGpa?.toString() || "0"),
      scienceGpa: parseFloat(app.scienceGpa?.toString() || "0"),
      englishGpa: parseFloat(app.englishGpa?.toString() || "0"),
      gpax: parseFloat(app.gpax?.toString() || "0"),
      examMathScore: parseFloat(app.examMathScore?.toString() || "0"),
      examScienceScore: parseFloat(app.examScienceScore?.toString() || "0"),
      mathSciGpa: mathSciGpaMap.get(app.id) || 0,
    }));

    // 3. Run Ranking Engine
    const ranked = rankApplicants(candidates);

    // 4. Batch update status to "ranked"
    await db.transaction(async (tx) => {
      const ids = eligibleApps.map((app) => app.id);
      await tx
        .update(applications)
        .set({
          status: "ranked",
          rankedAt: new Date(),
          exportedAt: null, // re-ranked: the earlier export no longer matches
          updatedAt: new Date(),
        })
        .where(inArray(applications.id, ids));

      settings.isRanked = true;
      saveSystemSettings(settings);
    });

    await recordAuditLog(
      "RUN_RANKING",
      `ประมวลผลจัดอันดับผู้สมัคร พสวท. ประจำปีการศึกษา ${getAcademicYear(settings)} สำเร็จ จำนวน ${ranked.length} คน${
        options.confirmWarnings
          ? ` (ยืนยันแม้มีใบสมัครรอตรวจ ${checklist.unreviewedCount} คน และไม่มีคะแนนสอบ ${checklist.missingScoreCount} คน)`
          : ""
      }`
    );

    revalidatePath("/admin/workflow");
    revalidatePath("/admin");
    return { success: true, count: ranked.length, settings };
  } catch (error: unknown) {
    console.error("Run ranking error:", error);
    const errorMsg = getErrorMessage(error, "เกิดข้อผิดพลาดในการประมวลผลจัดอันดับ");
    return { success: false, error: errorMsg };
  }
}

/**
 * Gets currently approved, ranked, or exported applications with their details and exam scores.
 */
export async function getRankedApplicantsAction(): Promise<RankedApplicantRecord[]> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  try {
    const apps = await db
      .select({
        id: applications.id,
        title: applications.title,
        firstName: applications.firstName,
        lastName: applications.lastName,
        schoolName: applications.schoolName,
        announcementOrder: applications.announcementOrder,
        mathGpa: applications.mathGpa,
        scienceGpa: applications.scienceGpa,
        englishGpa: applications.englishGpa,
        gpax: applications.gpax,
        status: applications.status,
        examId: examScores.examId,
        examMathScore: examScores.mathScore,
        examScienceScore: examScores.scienceScore,
      })
      .from(applications)
      .leftJoin(examScores, eq(applications.announcementOrder, examScores.announcementOrder))
      .where(inArray(applications.status, ["approved", "ranked", "exported"]));

    const ids = apps.map((app) => app.id);
    const allGrades = ids.length > 0
      ? await db
          .select({
            applicationId: courseGrades.applicationId,
            subjectGroup: courseGrades.subjectGroup,
            credit: courseGrades.credit,
            grade: courseGrades.grade,
          })
          .from(courseGrades)
          .where(inArray(courseGrades.applicationId, ids))
      : [];

    const gradesByApp = new Map<number, typeof allGrades>();
    allGrades.forEach((g) => {
      const list = gradesByApp.get(g.applicationId) || [];
      list.push(g);
      gradesByApp.set(g.applicationId, list);
    });

    const mathSciGpaMap = new Map<number, number>();
    ids.forEach((appId) => {
      const appGrades = gradesByApp.get(appId) || [];
      const mathSciEntries = appGrades.filter(
        (g) => g.subjectGroup === "math" || g.subjectGroup === "science"
      );
      let weightedSum = 0;
      let totalCredits = 0;
      mathSciEntries.forEach((g) => {
        const crVal = parseFloat(g.credit?.toString() || "0");
        const grVal = parseFloat(g.grade?.toString() || "0");
        weightedSum += crVal * grVal;
        totalCredits += crVal;
      });
      const mathSciGpa = totalCredits > 0
        ? Math.round((weightedSum / totalCredits + Number.EPSILON) * 100) / 100
        : 0;
      mathSciGpaMap.set(appId, mathSciGpa);
    });

    const candidates: ApplicantForRanking[] = apps.map((app) => ({
      id: app.id,
      firstName: app.firstName,
      lastName: app.lastName,
      announcementOrder: app.announcementOrder ?? 0,
      mathGpa: parseFloat(app.mathGpa?.toString() || "0"),
      scienceGpa: parseFloat(app.scienceGpa?.toString() || "0"),
      englishGpa: parseFloat(app.englishGpa?.toString() || "0"),
      gpax: parseFloat(app.gpax?.toString() || "0"),
      examMathScore: parseFloat(app.examMathScore?.toString() || "0"),
      examScienceScore: parseFloat(app.examScienceScore?.toString() || "0"),
      mathSciGpa: mathSciGpaMap.get(app.id) || 0,
    }));

    const ranked = rankApplicants(candidates);

    // Map back to include metadata
    const appMap = new Map(apps.map((a) => [a.id, a]));
    return ranked.map((r): RankedApplicantRecord => {
      const dbApp = appMap.get(r.id)!;
      return {
        ...r,
        title: dbApp.title || "",
        schoolName: dbApp.schoolName || "",
        examId: dbApp.examId || "ไม่มีข้อมูลคะแนนสอบ",
        status: dbApp.status,
      };
    });
  } catch (error) {
    console.error("Get ranked applicants error:", error);
    return [];
  }
}

/**
 * Exports ranked applicants to a base64 encoded Excel file.
 * Automatically marks the status as "exported".
 */
export async function exportRankedExcelAction(): Promise<{ success: boolean; data?: string; error?: string }> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  const settings = getSystemSettings();
  if (!settings.isRanked) {
    return { success: false, error: "กรุณาประมวลผลจัดอันดับ (Run Ranking) ก่อนทำการส่งออก Excel" };
  }

  try {
    const list = await getRankedApplicantsAction();
    // Someone approved after the last ranking run would shift everyone's rank: rank again first
    const notRanked = list.filter((item) => item.status === "approved");
    if (notRanked.length > 0) {
      return {
        success: false,
        error: `มีผู้สมัครที่อนุมัติแล้วแต่ยังไม่ได้จัดอันดับ ${notRanked.length} คน (เช่น ${notRanked
          .slice(0, 3)
          .map((item) => `${item.firstName} ${item.lastName}`)
          .join(", ")}) กรุณากด "ประมวลใหม่ (Rerun)" ก่อนส่งออก`,
      };
    }
    if (list.length === 0) {
      return { success: false, error: "ไม่มีชุดข้อมูลผู้สมัครที่จัดอันดับแล้วสำหรับส่งออก" };
    }

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("รายชื่อผู้จัดอันดับ พสวท.");

    // Define columns A to N
    sheet.columns = [
      { header: "ลำดับที่ (Rank)", key: "rank", width: 12 },
      { header: "เลขประจำตัวสอบ (Exam ID)", key: "examId", width: 22 },
      { header: "คำนำหน้า (Title)", key: "title", width: 12 },
      { header: "ชื่อสกุล (Full Name)", key: "fullName", width: 25 },
      { header: "โรงเรียนเดิม (School)", key: "school", width: 30 },
      { header: "คะแนนรวม (Total Score)", key: "totalScore", width: 15 },
      { header: "คะแนนคณิต (Math Score)", key: "mathScore", width: 15 },
      { header: "คะแนนวิทย์ (Sci Score)", key: "sciScore", width: 15 },
      { header: "ลำดับประกาศ พสวท. (Announcement Order)", key: "announcementOrder", width: 22 },
      { header: "GPA คณิตศาสตร์ (Math GPA)", key: "mathGpa", width: 15 },
      { header: "GPA วิทยาศาสตร์ (Sci GPA)", key: "scienceGpa", width: 15 },
      { header: "GPA คณิต + วิทย์ (Math + Sci GPA)", key: "mathSciGpa", width: 18 },
      { header: "GPA ภาษาอังกฤษ (Eng GPA)", key: "englishGpa", width: 15 },
      { header: "GPAX สะสมรวม (GPAX)", key: "gpax", width: 15 },
    ];

    // Format headers with a premium style (indigo color, bold white text)
    const headerRow = sheet.getRow(1);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4F46E5" }, // Indigo-600
      };
      cell.font = {
        name: "Sarabun",
        bold: true,
        color: { argb: "FFFFFFFF" },
        size: 11,
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true,
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFC7D2FE" } },
        bottom: { style: "medium", color: { argb: "FF312E81" } },
        left: { style: "thin", color: { argb: "FFC7D2FE" } },
        right: { style: "thin", color: { argb: "FFC7D2FE" } },
      };
    });

    // Populate data
    list.forEach((item) => {
      const row = sheet.addRow({
        rank: item.rank,
        examId: escapeExcelFormula(item.examId),
        title: escapeExcelFormula(item.title),
        fullName: escapeExcelFormula(`${item.firstName} ${item.lastName}`),
        school: escapeExcelFormula(item.schoolName),
        totalScore: item.totalExamScore,
        mathScore: item.examMathScore,
        sciScore: item.examScienceScore,
        announcementOrder: item.announcementOrder,
        mathGpa: item.mathGpa,
        scienceGpa: item.scienceGpa,
        mathSciGpa: item.mathSciGpa,
        englishGpa: item.englishGpa,
        gpax: item.gpax,
      });

      row.height = 22;

      // Center text and set fonts
      row.eachCell((cell, colNumber) => {
        cell.font = { name: "Sarabun", size: 10 };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };

        // Alignments: Numbers right, texts left, identifiers/order center
        if ([1, 2, 3, 9].includes(colNumber)) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else if ([4, 5].includes(colNumber)) {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          // Format scores and GPAs to 2 decimal places
          cell.numFmt = "0.00";
        }
      });
    });

    // Write to buffer
    const buffer = await workbook.xlsx.writeBuffer();
    const base64 = Buffer.from(buffer).toString("base64");

    // Update applicant statuses to "exported"
    await db.transaction(async (tx) => {
      const ids = list.map((item) => item.id);
      await tx
        .update(applications)
        .set({
          status: "exported",
          exportedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(inArray(applications.id, ids));
    });

    await recordAuditLog(
      "EXPORT_RANKING",
      `ส่งออกไฟล์ Excel รายงานผลการจัดอันดับสำเร็จ จำนวน ${list.length} คน`
    );

    revalidatePath("/admin/workflow");
    revalidatePath("/admin");

    return {
      success: true,
      data: base64,
    };
  } catch (error: unknown) {
    console.error("Export Excel error:", error);
    const errorMsg = getErrorMessage(error, "เกิดข้อผิดพลาดในการส่งออกไฟล์ Excel");
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Resets the entire system workflow status to let admins redo the review and ranking
 * for testing or corrections.
 */
export async function resetWorkflowAction() {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  try {
    await db.transaction(async (tx) => {
      // Revert applications with ranked/exported status back to approved
      await tx
        .update(applications)
        .set({
          status: "approved",
          rankedAt: null,
          exportedAt: null,
          updatedAt: new Date(),
        })
        .where(inArray(applications.status, ["ranked", "exported"]));

      const settings = {
        ...getSystemSettings(), // keep the registration deadline
        isRegistrationClosed: false,
        isRanked: false,
      };
      saveSystemSettings(settings);
    });

    await recordAuditLog(
      "RESET_WORKFLOW",
      "รีเซ็ตขั้นตอนการทำงานของระบบ (Reset Workflow) เพื่อเปิดระบบรับสมัครหรือจัดอันดับใหม่"
    );

    revalidateRegistrationPages();

    const settings = getSystemSettings();
    return { success: true, settings, registration: summarizeRegistration(settings) };
  } catch (error: unknown) {
    console.error("Reset workflow error:", error);
    const errorMsg = getErrorMessage(error, "เกิดข้อผิดพลาดในการรีเซ็ตสถานะระบบ");
    return { success: false, error: errorMsg };
  }
}

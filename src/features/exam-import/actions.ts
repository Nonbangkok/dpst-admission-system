"use server";

import ExcelJS from "exceljs";
import { db } from "@/db";
import { examScores, applications } from "@/db/schema";
import { inArray, ne, or } from "drizzle-orm";

import { getAdminSession } from "@/server/auth/admin-session";
import { revalidatePath } from "next/cache";
import { recordAuditLog } from "@/server/auth/security";
import { getErrorMessage } from "@/server/error-message";
import { resolveScoreColumns } from "./lib/score-columns";

export interface ParsedScoreRow {
  rowNum: number;
  examId: string;
  announcementOrder: number;
  mathScore: string;
  scienceScore: string;
  studentName: string | null; // matched applicant name
  status: "matched" | "mismatch";
}

export interface PreflightResult {
  success: boolean;
  isEncrypted?: boolean;
  totalRows: number;
  matchedCount: number;
  mismatchCount: number;
  rows: ParsedScoreRow[];
  error?: string;
  /** Shown above the preview when the file could be read but needs a careful look. */
  warning?: string;
}

export interface CommitScoreInput {
  examId: string;
  announcementOrder: number;
  mathScore: string;
  scienceScore: string;
}

const SCORE_PATTERN = /^\d{1,4}(\.\d{1,2})?$/;

/** A cell's value as text: the result of a formula, or plain text without formatting. */
function readCell(cell: ExcelJS.Cell): string {
  const value = cell.result ?? cell.value;
  if (value === null || value === undefined) return "";
  return (typeof value === "object" ? cell.text : String(value)).trim();
}

/** Returns the score with 2 decimals, or null if the text is not a valid score. */
function parseScore(text: string): string | null {
  const score = text === "" ? NaN : Number(text);
  const formatted = score.toFixed(2);
  return SCORE_PATTERN.test(formatted) ? formatted : null;
}

/**
 * Parses score sheet Excel file (Base64 encoded string) and conducts Preflight matching check.
 * Protects against Password-Protected / Encrypted workbooks.
 */
export async function parseExcelScoresAction(fileDataB64: string): Promise<PreflightResult> {
  // 1. Authorize Admin
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  try {
    const buffer = Buffer.from(fileDataB64, "base64");
    const workbook = new ExcelJS.Workbook();

    // 2. Load Workbook with protection detection
    try {
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    } catch (e: unknown) {
      const errorMsg = e instanceof Error ? e.message : "";
      const msg = errorMsg.toLowerCase();
      if (
        msg.includes("encrypt") ||
        msg.includes("password") ||
        msg.includes("protect") ||
        msg.includes("signature") ||
        msg.includes("zip")
      ) {
        return {
          success: false,
          isEncrypted: true,
          totalRows: 0,
          matchedCount: 0,
          mismatchCount: 0,
          rows: [],
          error: "ไฟล์ Excel นี้ติดการเข้ารหัสป้องกัน (Password Protected) หรือรูปแบบไม่ถูกต้อง กรุณาปลดล็อคไฟล์ก่อนนำเข้า",
        };
      }
      throw e;
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      return {
        success: false,
        totalRows: 0,
        matchedCount: 0,
        mismatchCount: 0,
        rows: [],
        error: "ไม่พบแผ่นงาน (Worksheet) ในไฟล์ Excel",
      };
    }

    // 3. Query applications to match by announcementOrder. Drafts are left out: they can share
    // an order with the real owner (the unique index excludes drafts), so their names would mislead.
    const allApps = await db
      .select({
        firstName: applications.firstName,
        lastName: applications.lastName,
        announcementOrder: applications.announcementOrder,
      })
      .from(applications)
      .where(ne(applications.status, "draft"));

    // Create an announcement order map for fast lookups
    const appMap = new Map<number, string>();
    allApps.forEach((app) => {
      if (app.announcementOrder !== null) {
        appMap.set(app.announcementOrder, `${app.firstName} ${app.lastName}`);
      }
    });

    // 4. Find the columns from the header row (refuses ambiguous headers instead of guessing)
    const headerRow = worksheet.getRow(1);
    const headers = Array.from({ length: Math.max(headerRow.cellCount, 4) }, (_, i) =>
      readCell(headerRow.getCell(i + 1))
    );
    const resolved = resolveScoreColumns(headers);
    if (!resolved.ok) {
      return { success: false, totalRows: 0, matchedCount: 0, mismatchCount: 0, rows: [], error: resolved.error };
    }
    const { examId: examIdCol, announcementOrder: orderCol, mathScore: mathCol, scienceScore: sciCol } =
      resolved.columns;

    // Without a header row the first student would be skipped as a header
    if (resolved.usedDefaultOrder && Number.isInteger(Number(headers[orderCol - 1])) && headers[orderCol - 1] !== "") {
      return {
        success: false,
        totalRows: 0,
        matchedCount: 0,
        mismatchCount: 0,
        rows: [],
        error:
          "แถวที่ 1 ต้องเป็นหัวตาราง (เลขประจำตัวสอบ, ลำดับประกาศ, คะแนนคณิตศาสตร์, คะแนนวิทยาศาสตร์) กรุณาเพิ่มแถวหัวตารางแล้วอัปโหลดใหม่",
      };
    }

    const parsedRows: ParsedScoreRow[] = [];
    const problems: string[] = [];
    const seenExamIds = new Set<string>();
    const seenOrders = new Set<number>();
    let matchedCount = 0;
    let mismatchCount = 0;

    // 5. Read row by row (skip header at row 1)
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip headers

      // Skip only rows with nothing in any cell; a student row with a missing ID or order is reported
      let rowHasValue = false;
      row.eachCell((cell) => {
        if (readCell(cell) !== "") rowHasValue = true;
      });
      if (!rowHasValue) return;

      const examId = readCell(row.getCell(examIdCol));
      const orderText = readCell(row.getCell(orderCol));
      if (!examId) {
        problems.push(`แถว ${rowNumber} ไม่มีเลขประจำตัวสอบ`);
        return;
      }
      if (!orderText) {
        problems.push(`แถว ${rowNumber} ไม่มีลำดับประกาศ`);
        return;
      }

      const announcementOrder = Number(orderText);
      const mathText = readCell(row.getCell(mathCol));
      const scienceText = readCell(row.getCell(sciCol));
      const mathScore = parseScore(mathText);
      const scienceScore = parseScore(scienceText);

      if (!Number.isInteger(announcementOrder) || announcementOrder <= 0) {
        problems.push(`แถว ${rowNumber} ลำดับประกาศ "${orderText}" ไม่ใช่ตัวเลข`);
        return;
      }
      if (mathScore === null || scienceScore === null) {
        const [subject, text] = mathScore === null ? ["คณิต", mathText] : ["วิทย์", scienceText];
        problems.push(`แถว ${rowNumber} คะแนน${subject} "${text || "ว่าง"}" ไม่ใช่คะแนน`);
        return;
      }
      if (seenExamIds.has(examId) || seenOrders.has(announcementOrder)) {
        problems.push(`แถว ${rowNumber} เลขประจำตัวสอบหรือลำดับประกาศซ้ำกับแถวอื่น`);
        return;
      }
      seenExamIds.add(examId);
      seenOrders.add(announcementOrder);

      const studentName = appMap.get(announcementOrder) || null;
      const status = studentName ? "matched" : "mismatch";

      if (status === "matched") {
        matchedCount++;
      } else {
        mismatchCount++;
      }

      parsedRows.push({
        rowNum: rowNumber,
        examId,
        announcementOrder,
        mathScore,
        scienceScore,
        studentName,
        status,
      });
    });

    if (problems.length > 0) {
      const shown = problems.slice(0, 5).join(", ");
      const more = problems.length > 5 ? ` และอีก ${problems.length - 5} แถว` : "";
      return {
        success: false,
        totalRows: 0,
        matchedCount: 0,
        mismatchCount: 0,
        rows: [],
        error: `ยังนำเข้าไม่ได้: ${shown}${more} กรุณาแก้ไฟล์แล้วอัปโหลดใหม่ (ผู้ขาดสอบให้ใส่ 0)`,
      };
    }

    return {
      success: true,
      totalRows: parsedRows.length,
      matchedCount,
      mismatchCount,
      rows: parsedRows,
      warning: resolved.usedDefaultOrder
        ? "ไม่พบชื่อหัวตารางที่รู้จัก ระบบอ่านคอลัมน์ A-D ตามลำดับของเทมเพลต (เลขประจำตัวสอบ, ลำดับประกาศ, คะแนนคณิตศาสตร์, คะแนนวิทยาศาสตร์) กรุณาตรวจสอบตัวอย่างข้อมูลด้านล่างก่อนยืนยัน"
        : undefined,
    };
  } catch (error: unknown) {
    console.error("Excel Preflight Parser Error:", error);
    const errorMsg = getErrorMessage(error, "เกิดข้อผิดพลาดในการวิเคราะห์ไฟล์ Excel");
    return {
      success: false,
      totalRows: 0,
      matchedCount: 0,
      mismatchCount: 0,
      rows: [],
      error: errorMsg,
    };
  }
}

/**
 * Commits multiple parsed scores into database inside a single SQL Transaction (atomic bulk replace).
 */
export async function commitExcelScoresAction(scores: CommitScoreInput[]) {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized access.");
  }

  if (scores.length === 0) {
    return { success: false, error: "ไม่มีชุดข้อมูลสำหรับบันทึก" };
  }

  if (!scores.every((s) => SCORE_PATTERN.test(s.mathScore) && SCORE_PATTERN.test(s.scienceScore))) {
    return { success: false, error: "มีคะแนนที่ไม่ใช่ตัวเลข กรุณาตรวจสอบไฟล์แล้วอัปโหลดใหม่" };
  }

  try {
    await db.transaction(async (tx) => {
      // Replace rows with the same exam ID or order, so a corrected file can also swap orders
      await tx.delete(examScores).where(
        or(
          inArray(examScores.examId, scores.map((s) => s.examId)),
          inArray(examScores.announcementOrder, scores.map((s) => s.announcementOrder))
        )
      );
      await tx.insert(examScores).values(
        scores.map(({ examId, announcementOrder, mathScore, scienceScore }) => ({
          examId,
          announcementOrder,
          mathScore,
          scienceScore,
        }))
      );
    });

    await recordAuditLog(
      "IMPORT_SCORES",
      `นำเข้าคะแนนสอบรอบแรก พสวท. ผ่านไฟล์ Excel สำเร็จ จำนวน ${scores.length} รายการ`
    );

    revalidatePath("/admin");
    return { success: true, count: scores.length };
  } catch (error: unknown) {
    console.error("Database commit exam scores error:", error);
    const errorMsg = getErrorMessage(error, "เกิดข้อผิดพลาดในการบันทึกข้อมูลเข้าสู่ฐานข้อมูล");
    return { success: false, error: errorMsg };
  }
}

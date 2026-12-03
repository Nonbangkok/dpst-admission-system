import { describe, expect, it, vi } from "vitest";
import ExcelJS from "exceljs";

vi.mock("@/db", () => ({ db: { select: () => ({ from: () => ({ where: async () => [] }) }) } }));
vi.mock("@/server/auth/admin-session", () => ({ getAdminSession: async () => ({ username: "admin" }) }));
vi.mock("@/server/auth/security", () => ({ recordAuditLog: vi.fn() }));

import { parseExcelScoresAction } from "./actions";

const TEMPLATE_HEADERS = ["เลขประจำตัวสอบ", "ลำดับประกาศ", "คะแนนคณิตศาสตร์", "คะแนนวิทยาศาสตร์"];

async function parse(rows: ExcelJS.CellValue[][], headers: ExcelJS.CellValue[] = TEMPLATE_HEADERS) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("scores");
  sheet.addRow(headers);
  rows.forEach((row) => sheet.addRow(row));
  return parseExcelScoresAction(Buffer.from(await workbook.xlsx.writeBuffer()).toString("base64"));
}

describe("parseExcelScoresAction", () => {
  it("reads numbers, text numbers and formula results", async () => {
    const result = await parse([["E1", 1, { formula: "40+45", result: 85 }, "78.5"], ["E2", 2, 0, { formula: "1-1", result: 0 }]]);
    expect(result.rows.map((r) => [r.mathScore, r.scienceScore])).toEqual([["85.00", "78.50"], ["0.00", "0.00"]]);
  });

  it.each([
    ["text", [["E1", 1, "ขาดสอบ", 60]]],
    ["a blank score", [["E1", 1, 50, null]]],
    ["a duplicate order", [["E1", 1, 50, 50], ["E2", 1, 50, 50]]],
    ["a blank exam ID", [["E1", 1, 50, 50], [null, 2, 60, 60]]],
    ["a blank order", [["E1", 1, 50, 50], ["E2", null, 60, 60]]],
  ])("refuses a file with %s", async (_name, rows) => {
    const result = await parse(rows);
    expect(result.success).toBe(false);
    expect(result.error).toContain("แถว");
  });

  it("names the row with a blank exam ID instead of dropping it", async () => {
    const result = await parse([["E1", 1, 50, 50], [null, 2, 60, 60]]);
    expect(result.error).toContain("แถว 3 ไม่มีเลขประจำตัวสอบ");
  });

  it("skips rows that are completely blank", async () => {
    const result = await parse([["E1", 1, 50, 50], [null, null, null, null], ["E2", 2, 60, 60]]);
    expect(result.success).toBe(true);
    expect(result.rows.map((r) => r.examId)).toEqual(["E1", "E2"]);
  });

  it("keeps the math column when a total column follows it", async () => {
    const result = await parse(
      [["E1", 1, 40, 45, 85, 7]],
      ["เลขประจำตัวสอบ", "ลำดับประกาศ", "คณิต", "วิทย์", "รวมคณิต+วิทย์", "ลำดับที่สอบได้"]
    );
    expect(result.success).toBe(true);
    expect(result.rows[0]).toMatchObject({ announcementOrder: 1, mathScore: "40.00", scienceScore: "45.00" });
  });

  it("refuses ambiguous headers", async () => {
    const result = await parse([["E1", 1, 40, 41, 45]], ["เลขประจำตัวสอบ", "ลำดับประกาศ", "คณิต 1", "คณิต 2", "วิทย์"]);
    expect(result.success).toBe(false);
    expect(result.error).toContain("หัวตารางไม่ชัดเจน");
  });

  it("refuses a sheet whose first row is a student instead of a header", async () => {
    const result = await parse([["E2", 2, 60, 60]], ["E1", 1, 50, 50]);
    expect(result.success).toBe(false);
    expect(result.error).toContain("หัวตาราง");
  });
});

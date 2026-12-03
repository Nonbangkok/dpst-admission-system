import { describe, expect, it, vi } from "vitest";
import ExcelJS from "exceljs";

vi.mock("@/db", () => ({ db: { select: () => ({ from: async () => [] }) } }));
vi.mock("@/server/auth/admin-session", () => ({ getAdminSession: async () => ({ username: "admin" }) }));
vi.mock("@/server/auth/security", () => ({ recordAuditLog: vi.fn() }));

import { parseExcelScoresAction } from "./actions";

async function parse(rows: ExcelJS.CellValue[][]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("scores");
  sheet.addRow(["เลขประจำตัวสอบ", "ลำดับประกาศ", "คะแนนคณิตศาสตร์", "คะแนนวิทยาศาสตร์"]);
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
  ])("refuses a file with %s", async (_name, rows) => {
    const result = await parse(rows);
    expect(result.success).toBe(false);
    expect(result.error).toContain("แถว");
  });
});

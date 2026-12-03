import { describe, expect, it } from "vitest";
import { columnLetter, resolveScoreColumns } from "./score-columns";

function columnsOf(headers: string[]) {
  const result = resolveScoreColumns(headers);
  if (!result.ok) throw new Error(result.error);
  return result.columns;
}

describe("resolveScoreColumns", () => {
  it("reads the template headers", () => {
    expect(columnsOf(["เลขประจำตัวสอบ", "ลำดับประกาศ", "คะแนนคณิตศาสตร์", "คะแนนวิทยาศาสตร์"])).toEqual({
      examId: 1,
      announcementOrder: 2,
      mathScore: 3,
      scienceScore: 4,
    });
  });

  it("reads English headers in any order", () => {
    expect(columnsOf(["science_score", "math_score", "announcement_order", "exam_id"])).toEqual({
      examId: 4,
      announcementOrder: 3,
      mathScore: 2,
      scienceScore: 1,
    });
  });

  it("does not let a later total column replace the math column", () => {
    const columns = columnsOf(["เลขประจำตัวสอบ", "ลำดับประกาศ", "คณิต", "วิทย์", "รวมคณิต+วิทย์"]);
    expect(columns.mathScore).toBe(3);
    expect(columns.scienceScore).toBe(4);
  });

  it("does not take a rank or row-number column as the announcement order", () => {
    const columns = columnsOf(["ลำดับที่", "เลขประจำตัวสอบ", "ลำดับประกาศ", "คะแนนคณิต", "คะแนนวิทย์", "ลำดับที่สอบได้"]);
    expect(columns.announcementOrder).toBe(3);
    expect(columns.examId).toBe(2);
  });

  it("prefers an exact header over a looser one", () => {
    const columns = columnsOf(["เลขประจำตัวสอบ", "ลำดับประกาศ", "คะแนนคณิตศาสตร์", "คณิต ตอนที่ 1", "คะแนนวิทยาศาสตร์"]);
    expect(columns.mathScore).toBe(3);
  });

  it("re-imports the ranking export, ignoring GPA and total columns", () => {
    const columns = columnsOf([
      "ลำดับที่ (Rank)",
      "เลขประจำตัวสอบ (Exam ID)",
      "คำนำหน้า (Title)",
      "ชื่อสกุล (Full Name)",
      "โรงเรียนเดิม (School)",
      "คะแนนรวม (Total Score)",
      "คะแนนคณิต (Math Score)",
      "คะแนนวิทย์ (Sci Score)",
      "ลำดับประกาศ พสวท. (Announcement Order)",
      "GPA คณิตศาสตร์ (Math GPA)",
      "GPA วิทยาศาสตร์ (Sci GPA)",
      "GPA คณิต + วิทย์ (Math + Sci GPA)",
    ]);
    expect(columns).toEqual({ examId: 2, announcementOrder: 9, mathScore: 7, scienceScore: 8 });
  });

  it("refuses two columns that could both be the math score, naming them", () => {
    const result = resolveScoreColumns(["เลขประจำตัวสอบ", "ลำดับประกาศ", "คณิต ภาค ก", "คณิต ภาค ข", "วิทย์"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("คะแนนคณิตศาสตร์");
    expect(result.error).toContain('คอลัมน์ C "คณิต ภาค ก"');
    expect(result.error).toContain('คอลัมน์ D "คณิต ภาค ข"');
  });

  it("refuses two exact announcement-order columns", () => {
    const result = resolveScoreColumns(["เลขประจำตัวสอบ", "ลำดับประกาศ", "คณิต", "วิทย์", "ลำดับประกาศ"]);
    expect(result.ok).toBe(false);
  });

  it("names the missing columns when only some headers are recognised", () => {
    const result = resolveScoreColumns(["รหัส", "ลำดับ", "คณิต", "วิทย์"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("เลขประจำตัวสอบ");
    expect(result.error).toContain("ลำดับประกาศ");
  });

  it("falls back to the template order when no header is recognised", () => {
    const result = resolveScoreColumns(["a", "b", "c", "d"]);
    expect(result).toEqual({
      ok: true,
      usedDefaultOrder: true,
      columns: { examId: 1, announcementOrder: 2, mathScore: 3, scienceScore: 4 },
    });
  });
});

describe("columnLetter", () => {
  it("converts column numbers to letters", () => {
    expect([1, 4, 26, 27, 52].map(columnLetter)).toEqual(["A", "D", "Z", "AA", "AZ"]);
  });
});

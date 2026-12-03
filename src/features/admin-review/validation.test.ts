import { describe, expect, it } from "vitest";
import {
  applicantCorrectionSchema,
  firstIssueMessage,
  generateTemporaryPassword,
  gradeEditsSchema,
  recoveryEmailSchema,
} from "./validation";

describe("gradeEditsSchema", () => {
  const edit = { id: 1, courseCode: "ค21101", courseName: "คณิตศาสตร์พื้นฐาน", credit: "1.50", grade: "3.5" };

  it("parses the strings typed into the grade table", () => {
    const parsed = gradeEditsSchema.parse([edit]);
    expect(parsed[0]).toMatchObject({ credit: 1.5, grade: 3.5 });
  });

  it("rejects grades and credits outside the applicant rules with a Thai message", () => {
    const result = gradeEditsSchema.safeParse([{ ...edit, grade: "3.7" }]);
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssueMessage(result.error)).toBe("เกรดไม่ถูกต้อง");
    expect(gradeEditsSchema.safeParse([{ ...edit, credit: "" }]).success).toBe(false);
    expect(gradeEditsSchema.safeParse([{ ...edit, courseCode: "ค22201" }]).success).toBe(false);
  });

  it("rejects an empty list", () => {
    expect(gradeEditsSchema.safeParse([]).success).toBe(false);
  });
});

describe("applicantCorrectionSchema", () => {
  const input = { title: "นาย", firstName: " สมชาย ", lastName: "ใจดี", announcementOrder: 12, gpax: 3.456 };

  it("trims names and rounds GPAX half-up to two decimals", () => {
    expect(applicantCorrectionSchema.parse(input)).toEqual({
      title: "นาย",
      firstName: "สมชาย",
      lastName: "ใจดี",
      announcementOrder: 12,
      gpax: "3.46",
    });
    expect(applicantCorrectionSchema.parse({ ...input, gpax: 3.445 }).gpax).toBe("3.45");
    expect(applicantCorrectionSchema.parse({ ...input, gpax: 1.005 }).gpax).toBe("1.01");
  });

  it("rejects an invalid order or GPAX, falling back to a Thai message", () => {
    for (const bad of [{ announcementOrder: 0 }, { announcementOrder: 1.5 }, { gpax: 4.01 }, { gpax: -1 }, { gpax: NaN }]) {
      const result = applicantCorrectionSchema.safeParse({ ...input, ...bad });
      expect(result.success).toBe(false);
      if (!result.success) expect(firstIssueMessage(result.error, "fallback")).toMatch(/[฀-๿]|fallback/);
    }
    expect(applicantCorrectionSchema.safeParse({ ...input, firstName: "  " }).success).toBe(false);
  });
});

describe("recoveryEmailSchema", () => {
  it("accepts a trimmed address and rejects garbage", () => {
    expect(recoveryEmailSchema.parse(" a@b.co ")).toBe("a@b.co");
    expect(recoveryEmailSchema.safeParse("not-an-email").success).toBe(false);
  });
});

describe("generateTemporaryPassword", () => {
  it("meets the 8-character minimum and avoids look-alike characters", () => {
    const passwords = Array.from({ length: 200 }, () => generateTemporaryPassword());
    for (const p of passwords) {
      expect(p).toHaveLength(10);
      expect(p).not.toMatch(/[0O1lI]/);
    }
    expect(new Set(passwords).size).toBe(passwords.length);
  });
});

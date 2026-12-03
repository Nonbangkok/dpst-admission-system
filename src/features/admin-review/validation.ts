import { randomInt } from "crypto";
import { z } from "zod";
import { applicationFormSchema, courseGradeInputSchema } from "@/features/applicant/validation";
import { roundHalfUpToTwoDecimals } from "@/features/ranking/grades";

/** Grade and credit arrive as the strings typed into the table ("3.5", "1.00"). */
const numericString = (schema: z.ZodNumber) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : value), schema);

export const gradeEditSchema = z.object({
  id: z.number().int().positive(),
  courseCode: courseGradeInputSchema.shape.courseCode,
  courseName: z.string().trim().min(1, "กรุณากรอกชื่อวิชา"),
  credit: numericString(courseGradeInputSchema.shape.credit),
  grade: numericString(courseGradeInputSchema.shape.grade),
});

export const gradeEditsSchema = z.array(gradeEditSchema).min(1, "ไม่มีรายวิชาให้บันทึก");

/** Staff corrections reuse the applicant form's rules for the same fields. */
export const applicantCorrectionSchema = z
  .object({
    title: applicationFormSchema.shape.title,
    firstName: z.string().trim().min(1, "กรุณากรอกชื่อจริง"),
    lastName: z.string().trim().min(1, "กรุณากรอกนามสกุล"),
    announcementOrder: applicationFormSchema.shape.announcementOrder,
    gpax: applicationFormSchema.shape.gpax,
  })
  .transform((value) => ({
    ...value,
    gpax: roundHalfUpToTwoDecimals(value.gpax).toFixed(2),
  }));

export const recoveryEmailSchema = z.string().trim().email("อีเมลไม่ถูกต้อง");

/** First Zod issue as a Thai message for the staff screen. */
export function firstIssueMessage(error: z.ZodError, fallback = "ข้อมูลไม่ถูกต้อง"): string {
  const issue = error.issues[0];
  // Zod's built-in messages are English; only the Thai rule messages are shown as-is
  const isThai = /[฀-๿]/.test(issue?.message ?? "");
  return issue && isThai ? issue.message : fallback;
}

// No look-alike characters (0/O, 1/l/I) so staff can read it out over the phone.
const TEMP_PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

/** Random temporary password, shown once to staff and never stored in plain text. */
export function generateTemporaryPassword(length = 10): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += TEMP_PASSWORD_ALPHABET[randomInt(TEMP_PASSWORD_ALPHABET.length)];
  }
  return result;
}

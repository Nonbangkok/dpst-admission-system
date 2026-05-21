import { z } from "zod";
import { isCoreSubjectCode } from "./course-code";
import { calculateWeightedAverage } from "../ranking/grades";

// 1. Thai National ID Checksum Validation
export function validateThaiNationalId(id: string): boolean {
  const cleanId = id.trim();
  if (!/^\d{13}$/.test(cleanId)) return false;

  // Check sum algorithm
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += parseInt(cleanId.charAt(i), 10) * (13 - i);
  }
  const checksum = (11 - (sum % 11)) % 10;
  return checksum === parseInt(cleanId.charAt(12), 10);
}

// 2. Individual Course Grade Zod Schema
export const courseGradeInputSchema = z.object({
  subjectGroup: z.enum(["math", "science", "english"]),
  semester: z.number().int().min(1).max(5),
  courseCode: z.string()
    .min(1, "กรุณากรอกรหัสวิชา")
    .refine((val) => isCoreSubjectCode(val), {
      message: "รหัสวิชาต้องเป็นวิชาพื้นฐาน (หลักที่ 3 ของส่วนที่เป็นตัวเลขต้องเป็น 1)",
    }),
  courseName: z.string().min(1, "กรุณากรอกชื่อวิชา"),
  credit: z.number().positive("หน่วยกิตต้องมากกว่าศูนย์"),
  grade: z.number().min(0, "เกรดต่ำสุดคือ 0.00").max(4, "เกรดสูงสุดคือ 4.00"),
});

export type CourseGradeInput = z.infer<typeof courseGradeInputSchema>;

// 3. Main Application Form Zod Schema
export const applicationFormSchema = z.object({
  nationalId: z.string()
    .length(13, "เลขบัตรประชาชนต้องมี 13 หลัก")
    .refine((val) => validateThaiNationalId(val), {
      message: "เลขบัตรประชาชนไม่ถูกต้องตามรูปแบบของกระทรวงมหาดไทย",
    }),
  title: z.string().min(1, "กรุณากรอกคำนำหน้านาม"),
  firstName: z.string().min(1, "กรุณากรอกชื่อจริง"),
  lastName: z.string().min(1, "กรุณากรอกนามสกุล"),
  announcementOrder: z.number().int().positive("ลำดับประกาศรอบแรกต้องมากกว่าศูนย์"),
  
  email: z.string().email("อีเมลไม่ถูกต้อง").optional().or(z.literal("")),
  phone: z.string().min(9, "เบอร์โทรศัพท์ผู้สมัครไม่ถูกต้อง").max(10, "เบอร์โทรศัพท์ผู้สมัครยาวเกินไป (ไม่เกิน 10 หลัก)"),
  guardianPhone: z.string().min(9, "เบอร์โทรศัพท์ผู้ปกครองไม่ถูกต้อง").max(10, "เบอร์โทรศัพท์ผู้ปกครองยาวเกินไป (ไม่เกิน 10 หลัก)"),
  
  addressNo: z.string().min(1, "กรุณากรอกบ้านเลขที่"),
  addressMoo: z.string().optional().default(""),
  addressSoi: z.string().optional().default(""),
  addressRoad: z.string().optional().default(""),
  addressSubdistrict: z.string().min(1, "กรุณากรอกตำบล/แขวง"),
  addressDistrict: z.string().min(1, "กรุณากรอกอำเภอ/เขต"),
  addressProvince: z.string().min(1, "กรุณากรอกจังหวัด"),
  addressZipcode: z.string().length(5, "รหัสไปรษณีย์ต้องมี 5 หลัก"),
  
  schoolName: z.string().min(1, "กรุณากรอกชื่อโรงเรียน"),
  schoolProvince: z.string().min(1, "กรุณากรอกจังหวัดของโรงเรียน"),
  
  gpax: z.number().min(0).max(4, "GPAX สูงสุดคือ 4.00"),
  grades: z.array(courseGradeInputSchema)
    .refine((grades) => {
      // Validate that there is exactly 15 grades: 5 semesters * 3 subject groups
      if (grades.length !== 15) return false;
      
      const groups = ["math", "science", "english"] as const;
      for (const group of groups) {
        const semesters = grades
          .filter((g) => g.subjectGroup === group)
          .map((g) => g.semester);
        
        // Semesters must be exactly [1, 2, 3, 4, 5]
        const uniqueSemesters = new Set(semesters);
        if (uniqueSemesters.size !== 5) return false;
        for (let sem = 1; sem <= 5; sem++) {
          if (!uniqueSemesters.has(sem)) return false;
        }
      }
      return true;
    }, {
      message: "ข้อมูลเกรดต้องครบทั้ง 5 ภาคเรียน สำหรับวิชาคณิตศาสตร์ วิทยาศาสตร์ และภาษาอังกฤษ (รวม 15 รายการ)",
    }),
});

export type ApplicationFormInput = z.infer<typeof applicationFormSchema>;

// 4. GPA Calculation & Minimum Requirement Verification
export interface CalculatedGpas {
  mathGpa: number;
  scienceGpa: number;
  englishGpa: number;
  gpax: number;
  isEligible: boolean;
  errors: string[];
}

export function calculateAndVerifyGpas(
  gpaxInput: number,
  grades: CourseGradeInput[]
): CalculatedGpas {
  const mathGrades = grades.filter((g) => g.subjectGroup === "math");
  const scienceGrades = grades.filter((g) => g.subjectGroup === "science");
  const englishGrades = grades.filter((g) => g.subjectGroup === "english");

  const mathGpa = calculateWeightedAverage(mathGrades);
  const scienceGpa = calculateWeightedAverage(scienceGrades);
  const englishGpa = calculateWeightedAverage(englishGrades);

  const errors: string[] = [];

  // Minimum GPA requirement checks
  if (gpaxInput < 3.00) {
    errors.push(`เกรดเฉลี่ยสะสมรวม (GPAX) ต้องไม่ต่ำกว่า 3.00 (ได้ ${gpaxInput.toFixed(2)})`);
  }
  if (mathGpa < 3.00) {
    errors.push(`เกรดเฉลี่ยสะสมวิชาคณิตศาสตร์พื้นฐาน 5 เทอม ต้องไม่ต่ำกว่า 3.00 (ได้ ${mathGpa.toFixed(2)})`);
  }
  if (scienceGpa < 3.00) {
    errors.push(`เกรดเฉลี่ยสะสมวิชาวิทยาศาสตร์พื้นฐาน 5 เทอม ต้องไม่ต่ำกว่า 3.00 (ได้ ${scienceGpa.toFixed(2)})`);
  }
  if (englishGpa < 2.75) {
    errors.push(`เกรดเฉลี่ยสะสมวิชาภาษาอังกฤษพื้นฐาน 5 เทอม ต้องไม่ต่ำกว่า 2.75 (ได้ ${englishGpa.toFixed(2)})`);
  }

  return {
    mathGpa,
    scienceGpa,
    englishGpa,
    gpax: gpaxInput,
    isEligible: errors.length === 0,
    errors,
  };
}

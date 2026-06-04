import { describe, expect, it, vi, beforeEach } from "vitest";

// Mock environment variables to prevent Zod validation errors on require
vi.mock("@/server/env", () => ({
  env: {
    DATABASE_URL: "postgres://mock:mock@localhost:5432/mock",
    UPLOAD_ROOT: "./uploads",
    SESSION_SECRET: "mock_session_secret_for_dev_only_987654321",
    NEXT_PUBLIC_APP_NAME: "DPST Admission Test",
  },
}));

// Mock system settings
vi.mock("@/lib/system-settings", () => ({
  getSystemSettings: vi.fn().mockReturnValue({
    isRegistrationClosed: false,
    isRanked: false,
  }),
  saveSystemSettings: vi.fn(),
}));

import {
  loginOrCreateApplication,
  submitOrUpdateApplication,
  getApplicationStatus,
} from "./actions";
import { db } from "@/db";

// Mock next/headers cookies
vi.mock("next/headers", () => {
  const store = new Map();
  return {
    cookies: () => ({
      get: (name: string) => ({ value: store.get(name) }),
      set: (name: string, value: string) => store.set(name, value),
      delete: (name: string) => store.delete(name),
    }),
  };
});

// Mock database client
vi.mock("@/db", () => {
  const mockDb = {
    query: {
      applications: {
        findFirst: vi.fn(),
      },
    },
    transaction: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    insert: vi.fn(),
  };
  return {
    db: mockDb,
  };
});

type MockGrade = {
  subjectGroup: "math" | "science" | "english";
  semester: number;
  courseCode: string;
  courseName: string;
  credit: number;
  grade: number;
};

// Helper mock grades generator
function generateMockGrades(gradeVal: number = 4.0, creditVal: number = 1.5): MockGrade[] {
  const grades: MockGrade[] = [];
  const groups = ["math", "science", "english"] as const;
  const prefixes = { math: "ค", science: "ว", english: "อ" };

  for (const group of groups) {
    for (let sem = 1; sem <= 5; sem++) {
      grades.push({
        subjectGroup: group,
        semester: sem,
        courseCode: `${prefixes[group]}2${sem}101`,
        courseName: `${group} core semester ${sem}`,
        credit: creditVal,
        grade: gradeVal,
      });
    }
  }
  return grades;
}

describe("Applicant Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("loginOrCreateApplication", () => {
    it("returns validation error for invalid national ID format", async () => {
      const res = await loginOrCreateApplication("invalid-id");
      expect(res.success).toBe(false);
      expect(res.error).toContain("เลขประจำตัวประชาชนไม่ถูกต้อง");
    });

    it("returns isNew: true and creates draft if application is not found", async () => {
      const draftApp = {
        id: 1,
        status: "draft",
        nationalId: "1200100412340",
        title: "",
        firstName: "",
        lastName: "",
        announcementOrder: null,
        gpax: null,
        mathGpa: null,
        scienceGpa: null,
        englishGpa: null,
        grades: [],
        attachments: [],
      };

      vi.mocked(db.query.applications.findFirst)
        .mockResolvedValueOnce(undefined as never)
        .mockResolvedValueOnce(undefined as never)
        .mockResolvedValueOnce(draftApp as never);

      vi.mocked(db.insert).mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 1, nationalId: "1200100412340", status: "draft" }]),
        }),
      } as never);

      const res = await loginOrCreateApplication("1200100412340");
      expect(res.success).toBe(true);
      expect(res.isNew).toBe(true);
      expect(res.application).toBeDefined();
      expect((res as { application?: { nationalId: string } }).application?.nationalId).toBe("1200100412340");
    });

    it("loads candidate data and checks locking if application already exists", async () => {
      const mockApp = {
        id: 42,
        status: "submitted",
        nationalId: "1200100412340",
        title: "นาย",
        firstName: "ทดสอบ",
        lastName: "ระบบ",
        announcementOrder: 1,
        gpax: "3.90",
        mathGpa: "4.00",
        scienceGpa: "3.80",
        englishGpa: "3.75",
        grades: [
          { subjectGroup: "math", semester: 1, courseCode: "ค21101", courseName: "คณิตศาสตร์", credit: "1.50", grade: "4.00" },
        ],
        attachments: [],
      };

      vi.mocked(db.query.applications.findFirst).mockResolvedValueOnce(mockApp as never);

      const res = await loginOrCreateApplication("1200100412340");
      expect(res.success).toBe(true);
      expect(res.isNew).toBe(false);
      expect(res.isLocked).toBe(false);
      expect(res.application).toBeDefined();
      expect(res.application?.gpax).toBe(3.90);
    });

    it("detects application as locked if status is ranked/exported", async () => {
      const mockApp = {
        id: 42,
        status: "ranked",
        nationalId: "1200100412340",
        firstName: "ทดสอบ",
        lastName: "ระบบ",
        announcementOrder: 1,
        grades: [],
        attachments: [],
      };

      vi.mocked(db.query.applications.findFirst).mockResolvedValueOnce(mockApp as never);

      const res = await loginOrCreateApplication("1200100412340");
      expect(res.success).toBe(true);
      expect(res.isLocked).toBe(true);
    });
  });

  describe("submitOrUpdateApplication", () => {
    const validFormInput = {
      nationalId: "1200100412340",
      title: "เด็กชาย",
      firstName: "สมชาย",
      lastName: "ดีใจ",
      announcementOrder: 42,
      email: "somchai@gmail.com",
      phone: "0812345678",
      guardianPhone: "0898765432",
      addressNo: "123/45",
      addressMoo: "2",
      addressSubdistrict: "ในเมือง",
      addressDistrict: "เมือง",
      addressProvince: "นครศรีธรรมราช",
      addressZipcode: "80000",
      schoolName: "โรงเรียนอนุบาล",
      schoolProvince: "นครศรีธรรมราช",
      gpax: 3.85,
      grades: generateMockGrades(3.5, 1.5),
    };

    it("saves new application successfully inside a transaction", async () => {
      // Mock session matches the candidate ID
      const { setSession } = await import("@/server/auth/session");
      await setSession({ nationalId: "1200100412340" });

      // Mock db.transaction callback
      vi.mocked(db.transaction).mockImplementation(async (callback) => {
        const mockTx = {
          query: {
            applications: {
              findFirst: vi.fn().mockResolvedValue(undefined), // new application
            },
          },
          insert: vi.fn().mockReturnValue({
            values: vi.fn().mockReturnValue({
              returning: vi.fn().mockReturnValue([{ id: 99 }]),
            }),
          }),
        };
        return (callback as unknown as (tx: typeof mockTx) => unknown)(mockTx);
      });

      const res = await submitOrUpdateApplication(validFormInput);
      expect(res.success).toBe(true);
      expect(res.applicationId).toBe(99);
    });

    it("reverts status to submitted if an approved application is updated", async () => {
      // Mock session matches the candidate ID
      const { setSession } = await import("@/server/auth/session");
      await setSession({ nationalId: "1200100412340" });

      const mockTx = {
        query: {
          applications: {
            findFirst: vi.fn().mockResolvedValue({ id: 42, status: "approved" }), // existing approved application
          },
        },
        update: vi.fn().mockReturnValue({
          set: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(true),
          }),
        }),
        delete: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(true),
        }),
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockResolvedValue(true),
        }),
      };

      vi.mocked(db.transaction).mockImplementation(async (callback) => {
        return (callback as unknown as (tx: typeof mockTx) => unknown)(mockTx);
      });

      const res = await submitOrUpdateApplication(validFormInput);
      expect(res.success).toBe(true);
      expect(mockTx.update).toHaveBeenCalled();
    });

    it("prevents updates if session is invalid or mismatches", async () => {
      const { destroySession } = await import("@/server/auth/session");
      await destroySession(); // destroy session

      const res = await submitOrUpdateApplication(validFormInput);
      expect(res.success).toBe(false);
      expect(res.error).toContain("เซสชันหมดอายุ");
    });
  });

  describe("getApplicationStatus", () => {
    it("returns application details including rejectionReason and timestamps", async () => {
      const mockApp = {
        id: 99,
        status: "rejected",
        nationalId: "1200100412340",
        firstName: "สมชาย",
        lastName: "ดีใจ",
        title: "เด็กชาย",
        announcementOrder: 42,
        schoolName: "โรงเรียนอนุบาล",
        schoolProvince: "นครศรีธรรมราช",
        rejectionReason: "ภาพถ่าย ปพ.1 ไม่ชัดเจน กรุณาอัปโหลดใหม่",
        gpax: "3.85",
        mathGpa: "3.80",
        scienceGpa: "3.80",
        englishGpa: "3.80",
        submittedAt: new Date("2026-05-20T10:00:00Z"),
        createdAt: new Date("2026-05-20T09:00:00Z"),
        attachments: [
          { id: 1, documentType: "photo", originalName: "photo.jpg" },
        ],
      };

      vi.mocked(db.query.applications.findFirst).mockResolvedValueOnce(mockApp as never);

      const res = await getApplicationStatus("1200100412340");
      expect(res.success).toBe(true);
      expect(res.status).toBe("rejected");
      expect(res.rejectionReason).toBe("ภาพถ่าย ปพ.1 ไม่ชัดเจน กรุณาอัปโหลดใหม่");
      expect(res.submittedAt).toBeDefined();
    });
  });
});

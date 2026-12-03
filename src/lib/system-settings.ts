import fs from "fs";
import path from "path";
import { DEFAULT_ACADEMIC_YEAR } from "./academic-year";

const SETTINGS_FILE = path.join(process.cwd(), "data", "system-settings.json");

export interface SystemSettings {
  isRegistrationClosed: boolean;
  isRanked: boolean;
  /** ISO date-time of the application deadline (used by the countdown). Optional. */
  registrationCloseAt?: string | null;
  /** ISO date-time when registration opens. Before it, registration is closed. Optional. */
  registrationOpenAt?: string | null;
  /** Buddhist-era academic year shown on public pages and the application form. */
  academicYear?: number;
}

/** The academic year from the settings, or the default. */
export function getAcademicYear(settings: SystemSettings): number {
  return settings.academicYear ?? DEFAULT_ACADEMIC_YEAR;
}

const DEFAULT_SETTINGS: SystemSettings = {
  isRegistrationClosed: false,
  isRanked: false,
  registrationCloseAt: null,
  registrationOpenAt: null,
  academicYear: DEFAULT_ACADEMIC_YEAR,
};

/**
 * Reads and parses the persistent JSON settings from the filesystem.
 */
export function getSystemSettings(): SystemSettings {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) {
      return { ...DEFAULT_SETTINGS };
    }
    const content = fs.readFileSync(SETTINGS_FILE, "utf-8");
    const parsed = JSON.parse(content);
    return {
      isRegistrationClosed: !!parsed.isRegistrationClosed,
      isRanked: !!parsed.isRanked,
      registrationCloseAt: parsed.registrationCloseAt ?? null,
      registrationOpenAt: parsed.registrationOpenAt ?? null,
      academicYear: Number.isInteger(parsed.academicYear) ? parsed.academicYear : DEFAULT_ACADEMIC_YEAR,
    };
  } catch (error) {
    console.error("Error reading system settings:", error);
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * Writes the updated system settings JSON back to the filesystem.
 * Throws if the file cannot be written, so the admin is not told a change was saved when it was not.
 */
export function saveSystemSettings(settings: SystemSettings): void {
  try {
    const dir = path.dirname(SETTINGS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    // Write a temp file then rename, so a crash mid-write cannot leave half a JSON file
    const tempFile = `${SETTINGS_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(settings, null, 2), "utf-8");
    fs.renameSync(tempFile, SETTINGS_FILE);
  } catch (error) {
    console.error("Error writing system settings:", error);
    throw new Error("บันทึกการตั้งค่าระบบไม่สำเร็จ กรุณาตรวจสอบสิทธิ์การเขียนโฟลเดอร์ data บนเซิร์ฟเวอร์");
  }
}

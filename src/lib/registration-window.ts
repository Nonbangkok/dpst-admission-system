import type { SystemSettings } from "./system-settings";

/**
 * Where registration stands right now:
 * - "not_open_yet": the opening date is set and still in the future
 * - "open": accepting applications
 * - "closed_by_deadline": the deadline has passed (admins have not locked it)
 * - "closed_manually": an admin closed (locked) registration
 */
export type RegistrationPhase = "not_open_yet" | "open" | "closed_by_deadline" | "closed_manually";

/** The deadline set in the admin settings, or REGISTRATION_DEADLINE as a fallback. */
export function getRegistrationDeadline(settings: SystemSettings): string | null {
  return settings.registrationCloseAt ?? process.env.REGISTRATION_DEADLINE ?? null;
}

/** The opening date set in the admin settings, if any. */
export function getRegistrationOpenAt(settings: SystemSettings): string | null {
  return settings.registrationOpenAt ?? null;
}

/** Milliseconds since epoch, or null when the value is empty or not a date. */
function toTime(iso: string | null): number | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? null : time;
}

/** Whether the deadline is set and has been reached. */
export function isDeadlinePassed(settings: SystemSettings, now: number = Date.now()): boolean {
  const deadline = toTime(getRegistrationDeadline(settings));
  return deadline !== null && now >= deadline;
}

export function getRegistrationPhase(settings: SystemSettings, now: number = Date.now()): RegistrationPhase {
  if (settings.isRegistrationClosed) return "closed_manually";
  const openAt = toTime(getRegistrationOpenAt(settings));
  if (openAt !== null && now < openAt) return "not_open_yet";
  if (isDeadlinePassed(settings, now)) return "closed_by_deadline";
  return "open";
}

/**
 * Whether registration is closed for an application with the given status.
 * A manual close applies to everyone. Before the opening date and after the deadline,
 * applicants who were sent back for correction ("rejected") can still edit until the manual close.
 */
export function isRegistrationClosed(
  settings: SystemSettings,
  applicationStatus?: string,
  now: number = Date.now()
): boolean {
  const phase = getRegistrationPhase(settings, now);
  if (phase === "closed_manually") return true;
  if (applicationStatus === "rejected") return false;
  return phase !== "open";
}

/** A date-time in Thai for messages, e.g. "1 มิถุนายน 2569 เวลา 08:30 น." (Bangkok time). */
export function formatThaiDateTime(iso: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  });
  const time = date.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Bangkok",
  });
  return `${day} เวลา ${time} น.`;
}

/** A Thai sentence describing the registration state, for the admin and public pages. */
export function describeRegistrationPhase(settings: SystemSettings, now: number = Date.now()): string {
  const phase = getRegistrationPhase(settings, now);
  const deadline = getRegistrationDeadline(settings);
  const openAt = getRegistrationOpenAt(settings);
  switch (phase) {
    case "closed_manually":
      return "ปิดรับสมัครแล้ว (เจ้าหน้าที่ปิดระบบ)";
    case "not_open_yet":
      return `ยังไม่เปิดรับสมัคร จะเปิดรับสมัครวันที่ ${formatThaiDateTime(openAt!)}`;
    case "closed_by_deadline":
      return `หมดเวลารับสมัครแล้ว (ครบกำหนด ${formatThaiDateTime(deadline!)}) ผู้สมัครที่ถูกส่งกลับให้แก้ไขยังแก้ไขได้จนกว่าเจ้าหน้าที่จะปิดระบบ`;
    case "open":
      return deadline ? `เปิดรับสมัคร ถึงวันที่ ${formatThaiDateTime(deadline)}` : "เปิดรับสมัคร (ไม่ได้กำหนดวันปิดรับสมัคร)";
  }
}

/** The registration state in a form that can be passed to client components. */
export interface RegistrationSummary {
  phase: RegistrationPhase;
  description: string;
  deadline: string | null;
  openAt: string | null;
  deadlinePassed: boolean;
}

export function summarizeRegistration(settings: SystemSettings, now: number = Date.now()): RegistrationSummary {
  return {
    phase: getRegistrationPhase(settings, now),
    description: describeRegistrationPhase(settings, now),
    deadline: getRegistrationDeadline(settings),
    openAt: getRegistrationOpenAt(settings),
    deadlinePassed: isDeadlinePassed(settings, now),
  };
}

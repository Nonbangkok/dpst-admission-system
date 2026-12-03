import type { SystemSettings } from "./system-settings";

/** The deadline set in the admin settings, or REGISTRATION_DEADLINE as a fallback. */
export function getRegistrationDeadline(settings: SystemSettings): string | null {
  return settings.registrationCloseAt ?? process.env.REGISTRATION_DEADLINE ?? null;
}

/**
 * Whether registration is closed for an application with the given status.
 * A manual close applies to everyone. After the deadline, applicants who were
 * sent back for correction ("rejected") can still edit until the manual close.
 */
export function isRegistrationClosed(
  settings: SystemSettings,
  applicationStatus?: string,
  now: number = Date.now()
): boolean {
  if (settings.isRegistrationClosed) return true;
  if (applicationStatus === "rejected") return false;

  const deadline = getRegistrationDeadline(settings);
  return deadline !== null && now >= new Date(deadline).getTime();
}

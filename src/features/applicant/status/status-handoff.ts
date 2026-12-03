/**
 * Hands a national ID from the apply flow to /status without putting it in the URL
 * (URLs end up in history, logs and referrers). Kept per tab and read only once.
 */
const STATUS_HANDOFF_KEY = "dpst_status_lookup";

export function setStatusHandoff(nationalId: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(STATUS_HANDOFF_KEY, nationalId);
  } catch {
    // Storage blocked: /status still works by typing the ID
  }
}

export function takeStatusHandoff(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const id = sessionStorage.getItem(STATUS_HANDOFF_KEY);
    sessionStorage.removeItem(STATUS_HANDOFF_KEY);
    return id;
  } catch {
    return null;
  }
}

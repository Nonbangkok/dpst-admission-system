/** Keeps only the digits, so "081-234-5678" and "081 234 5678" become "0812345678". */
export function normalizePhoneNumber(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

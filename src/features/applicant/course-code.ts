export function isCoreSubjectCode(courseCode: string): boolean {
  const normalized = courseCode.trim();
  const digits = Array.from(normalized).filter((character) =>
    /[0-9]/.test(character),
  );

  return digits[2] === "1";
}

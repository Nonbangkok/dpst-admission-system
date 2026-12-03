import { describe, expect, it } from "vitest";
import { isRegistrationClosed } from "./registration-window";

const deadline = "2026-06-01T10:00:00.000Z";
const before = Date.parse("2026-06-01T09:59:59.000Z");
const after = Date.parse("2026-06-01T10:00:00.000Z");
const open = { isRegistrationClosed: false, isRanked: false, registrationCloseAt: deadline };

describe("isRegistrationClosed", () => {
  it("stays open when no deadline is set", () => {
    expect(isRegistrationClosed({ ...open, registrationCloseAt: null })).toBe(false);
  });

  it("closes once the deadline is reached", () => {
    expect(isRegistrationClosed(open, "draft", before)).toBe(false);
    expect(isRegistrationClosed(open, "draft", after)).toBe(true);
    expect(isRegistrationClosed(open, undefined, after)).toBe(true);
  });

  it("lets rejected applicants correct their form after the deadline, until the manual close", () => {
    expect(isRegistrationClosed(open, "rejected", after)).toBe(false);
    expect(isRegistrationClosed({ ...open, isRegistrationClosed: true }, "rejected", before)).toBe(true);
  });
});

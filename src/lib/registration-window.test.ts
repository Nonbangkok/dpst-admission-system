import { describe, expect, it } from "vitest";
import { describeRegistrationPhase, getRegistrationPhase, isRegistrationClosed } from "./registration-window";

const deadline = "2026-06-01T10:00:00.000Z";
const before = Date.parse("2026-06-01T09:59:59.000Z");
const after = Date.parse("2026-06-01T10:00:00.000Z");
const open = { isRegistrationClosed: false, isRanked: false, registrationCloseAt: deadline };

const openAt = "2026-05-01T01:00:00.000Z";
const beforeOpening = Date.parse("2026-05-01T00:59:59.000Z");
const atOpening = Date.parse("2026-05-01T01:00:00.000Z");
const scheduled = { ...open, registrationOpenAt: openAt };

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

  it("is closed before the opening date and opens on it", () => {
    expect(isRegistrationClosed(scheduled, undefined, beforeOpening)).toBe(true);
    expect(isRegistrationClosed(scheduled, "draft", beforeOpening)).toBe(true);
    expect(isRegistrationClosed(scheduled, undefined, atOpening)).toBe(false);
  });

  it("reopens when an admin moves the deadline into the future", () => {
    expect(isRegistrationClosed(open, undefined, after)).toBe(true);
    const extended = { ...open, registrationCloseAt: "2026-06-10T10:00:00.000Z" };
    expect(isRegistrationClosed(extended, undefined, after)).toBe(false);
  });

  it("ignores dates that cannot be read", () => {
    expect(isRegistrationClosed({ ...open, registrationCloseAt: "not a date", registrationOpenAt: "nope" }, undefined, after)).toBe(false);
  });
});

describe("getRegistrationPhase", () => {
  it("reports each phase", () => {
    expect(getRegistrationPhase(scheduled, beforeOpening)).toBe("not_open_yet");
    expect(getRegistrationPhase(scheduled, atOpening)).toBe("open");
    expect(getRegistrationPhase(scheduled, after)).toBe("closed_by_deadline");
    expect(getRegistrationPhase({ ...scheduled, isRegistrationClosed: true }, atOpening)).toBe("closed_manually");
  });
});

describe("describeRegistrationPhase", () => {
  it("tells when registration opens, in Thai and Bangkok time", () => {
    // 01:00 UTC is 08:00 in Bangkok; 2026 is พ.ศ. 2569
    const text = describeRegistrationPhase(scheduled, beforeOpening);
    expect(text).toContain("ยังไม่เปิดรับสมัคร");
    expect(text).toContain("2569");
    expect(text).toContain("08:00");
  });
});

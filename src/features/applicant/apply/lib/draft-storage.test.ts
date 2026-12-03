import { describe, expect, it } from "vitest";
import { shouldPreferLocalDraft, type ApplyDraftSnapshot } from "./draft-storage";
import { DEFAULT_COURSES } from "../constants";

function snapshot(overrides: Partial<ApplyDraftSnapshot>): ApplyDraftSnapshot {
  return {
    step: 3,
    personal: { title: "", firstName: "", lastName: "", announcementOrder: "" },
    contactAddress: {
      email: "",
      phone: "",
      guardianPhone: "",
      addressNo: "",
      addressMoo: "",
      addressSoi: "",
      addressRoad: "",
      addressSubdistrict: "",
      addressDistrict: "",
      addressProvince: "",
      addressZipcode: "",
    },
    school: { schoolName: "", schoolProvince: "" },
    gpaxInput: "",
    grades: DEFAULT_COURSES,
    consentChecked: false,
    savedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("shouldPreferLocalDraft", () => {
  it("uses the server copy when there is no local draft", () => {
    expect(shouldPreferLocalDraft(null, "2026-12-01T10:00:00.000Z")).toBe(false);
  });

  it("uses the local draft when the server has nothing saved", () => {
    expect(shouldPreferLocalDraft(snapshot({}), null)).toBe(true);
  });

  it("uses the local draft when it is newer than the server copy", () => {
    expect(shouldPreferLocalDraft(snapshot({}), "2026-12-01T09:59:59.000Z")).toBe(true);
  });

  it("keeps the local draft when the newer server copy is this browser's own autosave", () => {
    const local = snapshot({ serverSyncedAt: "2026-12-01T10:00:01.500Z" });
    expect(shouldPreferLocalDraft(local, "2026-12-01T10:00:01.500Z")).toBe(true);
  });

  it("uses the server copy when it changed after this browser last saved", () => {
    const local = snapshot({ serverSyncedAt: "2026-12-01T10:00:01.500Z" });
    expect(shouldPreferLocalDraft(local, "2026-12-01T11:00:00.000Z")).toBe(false);
  });

  it("uses the server copy when this browser never saved to the server", () => {
    expect(shouldPreferLocalDraft(snapshot({}), "2026-12-01T11:00:00.000Z")).toBe(false);
  });
});

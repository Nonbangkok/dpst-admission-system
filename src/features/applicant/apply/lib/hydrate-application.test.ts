import { describe, expect, it } from "vitest";
import { hydrateFromApplication, mergeWithLocalDraft } from "./hydrate-application";
import { DEFAULT_COURSES } from "../constants";

describe("hydrateFromApplication", () => {
  it("keeps the transcript sides apart whatever order the files come in", () => {
    const { attachmentsList } = hydrateFromApplication({
      attachments: [
        { id: 3, documentType: "transcript", isTranscriptBack: true },
        { id: 5, documentType: "transcript", isTranscriptBack: false },
      ],
    });
    expect(attachmentsList.transcriptFront?.id).toBe(5);
    expect(attachmentsList.transcriptBack?.id).toBe(3);
  });

  it("brings back courses that are not filled in yet as blank rows", () => {
    const saved = { subjectGroup: "math", semester: 1, courseCode: "ค21101", courseName: "", credit: 1.5, grade: 4 };
    const { grades } = hydrateFromApplication({ grades: [saved] });
    expect(grades).toHaveLength(15);
    expect(grades.filter((g) => g.grade === "")).toHaveLength(14);
  });
});

describe("mergeWithLocalDraft", () => {
  const server = hydrateFromApplication({ firstName: "เซิร์ฟเวอร์", updatedAt: "2026-12-01T10:00:00.000Z" });
  const local = {
    step: 4,
    personal: { title: "นาย", firstName: "เครื่อง", lastName: "", announcementOrder: "" },
    contactAddress: server.contactAddress,
    school: server.school,
    gpaxInput: "3.50",
    grades: [{ ...DEFAULT_COURSES[0], courseCode: "ค21101" }, ...DEFAULT_COURSES.slice(1)],
    consentChecked: true,
  };

  it("keeps the step and consent from this browser when the server copy wins", () => {
    const merged = mergeWithLocalDraft(server, local, false);
    expect(merged.personal.firstName).toBe("เซิร์ฟเวอร์");
    expect(merged.step).toBe(4);
    expect(merged.consentChecked).toBe(true);
  });

  it("keeps half-filled grade rows when the local draft wins", () => {
    const merged = mergeWithLocalDraft(server, local, true);
    expect(merged.personal.firstName).toBe("เครื่อง");
    expect(merged.grades[0].courseCode).toBe("ค21101");
    expect(merged.step).toBe(4);
  });

  it("always takes the recovery email from the server", () => {
    const withEmail = { ...server, contactAddress: { ...server.contactAddress, email: "real@example.com" } };
    const stale = { ...local, contactAddress: { ...local.contactAddress, email: "old@example.com" } };
    expect(mergeWithLocalDraft(withEmail, stale, true).contactAddress.email).toBe("real@example.com");
  });

  it("starts at step 1 without a local draft", () => {
    const merged = mergeWithLocalDraft(server, null, false);
    expect(merged.step).toBe(1);
    expect(merged.consentChecked).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { hydrateFromApplication } from "./hydrate-application";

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

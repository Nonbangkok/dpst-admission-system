/**
 * Finds the four score-sheet columns from the header row.
 *
 * Each field is matched in priority order:
 *  1. a header that is exactly one of the field's names (e.g. "คะแนนคณิตศาสตร์", "math_score")
 *  2. otherwise a header that contains one of the field's keywords, ignoring totals, averages
 *     and GPAs (e.g. "รวมคณิต+วิทย์", "GPA คณิตศาสตร์") and headers that fit two subjects.
 * Two candidates at the same priority are refused instead of guessing, because picking the
 * wrong column attaches scores to the wrong students.
 */

export type ScoreField = "examId" | "announcementOrder" | "mathScore" | "scienceScore";

export type ScoreColumns = Record<ScoreField, number>;

export type ResolveColumnsResult =
  | { ok: true; columns: ScoreColumns; usedDefaultOrder: boolean }
  | { ok: false; error: string };

type FieldRule = {
  label: string;
  exact: string[];
  keywords: string[];
};

const FIELD_RULES: Record<ScoreField, FieldRule> = {
  examId: {
    label: "เลขประจำตัวสอบ",
    exact: ["เลขประจำตัวสอบ", "เลขที่นั่งสอบ", "รหัสประจำตัวสอบ", "exam_id", "exam id", "examid"],
    keywords: ["เลขประจำตัวสอบ", "เลขที่นั่งสอบ", "รหัสประจำตัวสอบ", "exam_id", "exam id"],
  },
  announcementOrder: {
    label: "ลำดับประกาศ",
    exact: ["ลำดับประกาศ", "ลำดับที่ประกาศ", "ลำดับตามประกาศ", "announcement_order", "announcement order"],
    // Not the bare word "ลำดับ": "ลำดับที่" and "ลำดับที่สอบได้" are other columns
    keywords: ["ลำดับประกาศ", "ลำดับที่ประกาศ", "ลำดับตามประกาศ", "announcement_order", "announcement order"],
  },
  mathScore: {
    label: "คะแนนคณิตศาสตร์",
    exact: ["คะแนนคณิตศาสตร์", "คะแนนคณิต", "คณิตศาสตร์", "คณิต", "math", "math_score", "math score"],
    keywords: ["คณิต", "math"],
  },
  scienceScore: {
    label: "คะแนนวิทยาศาสตร์",
    exact: [
      "คะแนนวิทยาศาสตร์",
      "คะแนนวิทย์",
      "วิทยาศาสตร์",
      "วิทย์",
      "science",
      "science_score",
      "science score",
      "sci",
      "sci_score",
    ],
    keywords: ["วิทย์", "วิทยาศาสตร์", "science", "sci"],
  },
};

const FIELDS = Object.keys(FIELD_RULES) as ScoreField[];
const SUBJECT_FIELDS: ScoreField[] = ["mathScore", "scienceScore"];

/** Headers that hold a derived number, never a single subject's score. */
const DERIVED_MARKERS = ["รวม", "total", "sum", "+", "เฉลี่ย", "average", "avg", "gpa", "เกรด", "grade", "ร้อยละ", "%"];

const DEFAULT_COLUMNS: ScoreColumns = { examId: 1, announcementOrder: 2, mathScore: 3, scienceScore: 4 };

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

/** "คะแนนคณิต (Math Score)" -> "คะแนนคณิต", so our own export can be re-imported. */
function withoutParentheses(text: string): string {
  return text.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

/** Column number to its Excel letter: 1 -> A, 27 -> AA. */
export function columnLetter(column: number): string {
  let letters = "";
  for (let n = column; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return letters;
}

function matchesKeyword(header: string, field: ScoreField): boolean {
  return FIELD_RULES[field].keywords.some((keyword) => header.includes(keyword));
}

function isCandidate(header: string, field: ScoreField): boolean {
  if (!matchesKeyword(header, field)) return false;
  if (!SUBJECT_FIELDS.includes(field)) return true;
  if (DERIVED_MARKERS.some((marker) => header.includes(marker))) return false;
  // "คะแนนคณิตวิทย์" fits both subjects: it is not one subject's score
  return !SUBJECT_FIELDS.some((other) => other !== field && matchesKeyword(header, other));
}

/**
 * @param headers header text by column number (index 0 is column A). Empty strings for blank cells.
 */
export function resolveScoreColumns(headers: string[]): ResolveColumnsResult {
  const cells = headers.map((text, index) => ({
    column: index + 1,
    raw: text.trim(),
    text: normalize(text),
    bare: normalize(withoutParentheses(text)),
  }));
  const describe = (column: number) => `คอลัมน์ ${columnLetter(column)} "${cells[column - 1].raw}"`;

  const found: Partial<ScoreColumns> = {};
  const missing: ScoreField[] = [];

  for (const field of FIELDS) {
    const rule = FIELD_RULES[field];
    const exact = cells.filter((cell) => cell.text && (rule.exact.includes(cell.text) || rule.exact.includes(cell.bare)));
    const candidates = exact.length > 0 ? exact : cells.filter((cell) => cell.text && isCandidate(cell.bare, field));

    if (candidates.length > 1) {
      return {
        ok: false,
        error: `หัวตารางไม่ชัดเจน: มีหลายคอลัมน์ที่อาจเป็น "${rule.label}" (${candidates
          .map((cell) => describe(cell.column))
          .join(", ")}) กรุณาเปลี่ยนชื่อหัวตารางให้เหลือคอลัมน์ "${rule.label}" เพียงคอลัมน์เดียว`,
      };
    }
    if (candidates.length === 1) {
      found[field] = candidates[0].column;
    } else {
      missing.push(field);
    }
  }

  // No header recognised at all: the sheet uses the template's column order (A-D)
  if (missing.length === FIELDS.length) {
    return { ok: true, columns: DEFAULT_COLUMNS, usedDefaultOrder: true };
  }

  if (missing.length > 0) {
    return {
      ok: false,
      error: `ไม่พบคอลัมน์ ${missing.map((field) => `"${FIELD_RULES[field].label}"`).join(", ")} ในแถวหัวตาราง (แถวที่ 1) กรุณาตั้งชื่อหัวตารางตามเทมเพลต`,
    };
  }

  const columns = found as ScoreColumns;
  const shared = FIELDS.find((field) => FIELDS.some((other) => other !== field && columns[other] === columns[field]));
  if (shared) {
    return {
      ok: false,
      error: `หัวตารางไม่ชัดเจน: ${describe(columns[shared])} ตรงกับข้อมูลมากกว่าหนึ่งประเภท กรุณาแยกคอลัมน์ให้ชัดเจน`,
    };
  }

  return { ok: true, columns, usedDefaultOrder: false };
}

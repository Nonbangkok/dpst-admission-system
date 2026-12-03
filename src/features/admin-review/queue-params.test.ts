import { describe, expect, it } from "vitest";
import { parseQueueFilters, queueQueryString } from "./queue-params";

describe("parseQueueFilters", () => {
  it("keeps valid filters and drops invalid ones", () => {
    expect(parseQueueFilters({ q: " สมชาย ", status: "ranked", page: "3" })).toEqual({ q: "สมชาย", status: "ranked", page: 3 });
    expect(parseQueueFilters({ status: "bogus", page: "-2" })).toEqual({ q: "", status: "", page: 1 });
    expect(parseQueueFilters({ status: ["exported", "draft"], page: "abc" })).toEqual({ q: "", status: "exported", page: 1 });
  });
});

describe("queueQueryString", () => {
  it("omits defaults and encodes values", () => {
    expect(queueQueryString({})).toBe("");
    expect(queueQueryString({ q: "", status: "", page: 1 })).toBe("");
    expect(queueQueryString({ q: "a b&c", status: "submitted", page: 2 })).toBe("?q=a+b%26c&status=submitted&page=2");
  });

  it("round-trips through parseQueueFilters", () => {
    const filters = { q: "โรงเรียน", status: "approved" as const, page: 4 };
    const params = Object.fromEntries(new URLSearchParams(queueQueryString(filters).slice(1)));
    expect(parseQueueFilters(params)).toEqual(filters);
  });
});

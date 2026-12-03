import { afterEach, describe, expect, it, vi } from "vitest";

let forwardedFor = "";
vi.mock("next/headers", () => ({
  headers: () => ({ get: (name: string) => (name === "x-forwarded-for" ? forwardedFor : null) }),
}));
vi.mock("@/db", () => ({ db: {} }));
vi.mock("./admin-session", () => ({ getAdminSession: vi.fn() }));

import { getClientIp } from "./security";

describe("getClientIp", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("ignores addresses forged by the client", async () => {
    forwardedFor = "203.0.113.9, 198.51.100.7";
    expect(await getClientIp()).toBe("198.51.100.7");
  });

  it("skips additional trusted proxies", async () => {
    vi.stubEnv("TRUSTED_PROXY_HOPS", "2");
    forwardedFor = "203.0.113.9, 198.51.100.7, 10.0.0.1";
    expect(await getClientIp()).toBe("198.51.100.7");
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { sendResetPinEmail } from "./email";

describe("sendResetPinEmail", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("never logs the PIN in production, and fails when email isn't configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    const logs: unknown[] = [];
    for (const level of ["log", "warn", "error", "info"] as const) {
      vi.spyOn(console, level).mockImplementation((...args) => void logs.push(...args));
    }
    await expect(sendResetPinEmail("a@example.com", "482913")).rejects.toThrow();
    expect(JSON.stringify(logs)).not.toContain("482913");
  });

  it("logs the PIN to the console in development when email isn't configured", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("RESEND_API_KEY", "");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await sendResetPinEmail("a@example.com", "482913");
    expect(JSON.stringify(log.mock.calls)).toContain("482913");
  });
});

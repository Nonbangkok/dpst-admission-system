import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/env", () => ({
  env: {
    DATABASE_URL: "postgres://mock:mock@localhost:5432/mock",
    UPLOAD_ROOT: "./uploads",
    SESSION_SECRET: "mock_session_secret_for_dev_only_987654321",
  },
}));
vi.mock("@/lib/system-settings", () => ({
  getSystemSettings: vi.fn().mockReturnValue({ isRegistrationClosed: false, isRanked: false }),
}));

let clientIp = "198.51.100.1";
const cookieStore = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: () => ({
    get: (name: string) => (cookieStore.has(name) ? { value: cookieStore.get(name) } : undefined),
    set: (name: string, value: string) => cookieStore.set(name, value),
    delete: (name: string) => cookieStore.delete(name),
  }),
  headers: () => ({ get: (name: string) => (name === "x-forwarded-for" ? clientIp : null) }),
}));

const sendResetPinEmail = vi.fn();
vi.mock("@/server/utils/email", () => ({ sendResetPinEmail: (...args: unknown[]) => sendResetPinEmail(...args) }));

// In-memory stand-in for the login_attempts upsert: just counts per key
const counters = new Map<string, number>();
const updates: Record<string, unknown>[] = [];
vi.mock("@/db", () => {
  const chain = {
    set: (values: Record<string, unknown>) => {
      updates.push(values);
      return chain;
    },
    where: () => chain,
    returning: async () => [{ id: 1 }],
    then: (resolve: (v: unknown) => void) => resolve(undefined),
  };
  return {
    db: {
      query: {
        applications: { findFirst: vi.fn() },
        loginAttempts: { findFirst: vi.fn().mockResolvedValue(undefined) },
      },
      execute: vi.fn(async (query: { queryChunks: unknown[] }) => {
        const key = query.queryChunks.find((c) => typeof c === "string") as string;
        const attempts = (counters.get(key) ?? 0) + 1;
        counters.set(key, attempts);
        return [{ attempts, blocked_until: null }];
      }),
      update: vi.fn(() => chain),
    },
  };
});

import { changeRecoveryEmail, requestPasswordResetPin, verifyResetPin } from "./actions";
import { hashPassword } from "@/server/auth/security";
import { setSession } from "@/server/auth/session";
import { db } from "@/db";

const NID = "1200100412340";

describe("applicant auth actions", () => {
  beforeEach(() => {
    vi.mocked(db.query.applications.findFirst).mockReset();
    sendResetPinEmail.mockReset();
    counters.clear();
    updates.length = 0;
  });

  it("does not let a stranger with only the national ID use up the owner's PIN requests", async () => {
    vi.mocked(db.query.applications.findFirst).mockResolvedValue({ id: 1, email: "owner@example.com" } as never);
    for (let i = 0; i < 20; i++) {
      clientIp = `203.0.113.${i}`;
      const res = await requestPasswordResetPin(NID, "guess@example.com");
      expect(res.error).toContain("อีเมลไม่ตรง");
    }
    clientIp = "198.51.100.77";
    const owner = await requestPasswordResetPin(NID, "owner@example.com");
    expect(owner.success).toBe(true);
    expect(sendResetPinEmail).toHaveBeenCalledOnce();
  });

  it("does not touch updatedAt when issuing a PIN", async () => {
    clientIp = "198.51.100.2";
    vi.mocked(db.query.applications.findFirst).mockResolvedValue({ id: 1, email: "owner@example.com" } as never);
    await requestPasswordResetPin(NID, "owner@example.com");
    expect(updates.length).toBeGreaterThan(0);
    for (const values of updates) expect(values).not.toHaveProperty("updatedAt");
  });

  it("reports honestly when the PIN email could not be sent", async () => {
    clientIp = "198.51.100.3";
    vi.mocked(db.query.applications.findFirst).mockResolvedValue({ id: 1, email: "owner@example.com" } as never);
    sendResetPinEmail.mockRejectedValueOnce(new Error("Resend down"));
    const res = await requestPasswordResetPin(NID, "owner@example.com");
    expect(res.success).toBe(false);
    expect(res.error).toContain("ไม่สามารถส่งอีเมล");
  });

  it("voids the PIN after 5 wrong tries", async () => {
    const app = {
      id: 1,
      resetPin: await hashPassword("123456"),
      resetPinExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    };
    vi.mocked(db.query.applications.findFirst).mockResolvedValue(app as never);
    for (let i = 0; i < 4; i++) {
      clientIp = `203.0.113.${100 + i}`;
      expect((await verifyResetPin({ nationalId: NID, pin: "000000" })).error).toContain("ไม่ถูกต้อง");
    }
    const fifth = await verifyResetPin({ nationalId: NID, pin: "000000" });
    expect(fifth.error).toContain("ถูกยกเลิก");
    expect(updates).toContainEqual({ resetPin: null, resetPinExpiresAt: null });
  });

  it("counts PIN guesses per applicant across IPs", async () => {
    vi.mocked(db.query.applications.findFirst).mockResolvedValue({ id: 1, resetPin: null } as never);
    clientIp = "203.0.113.200";
    await verifyResetPin({ nationalId: NID, pin: "000000" });
    clientIp = "203.0.113.201";
    await verifyResetPin({ nationalId: NID, pin: "000000" });
    expect(counters.get(NID)).toBe(2);
    expect(counters.get(`${NID}@203.0.113.200`)).toBe(1);
  });

  it("needs the current password to change the recovery email", async () => {
    const passwordHash = await hashPassword("correct-password");
    vi.mocked(db.query.applications.findFirst).mockResolvedValue({ id: 1, passwordHash, sessionsRevokedAt: null } as never);
    await setSession({ nationalId: NID, passwordHash });

    const wrong = await changeRecoveryEmail({ currentPassword: "nope-nope", newEmail: "new@example.com" });
    expect(wrong.success).toBe(false);
    expect(updates).not.toContainEqual({ email: "new@example.com" });

    const ok = await changeRecoveryEmail({ currentPassword: "correct-password", newEmail: "new@example.com" });
    expect(ok.success).toBe(true);
    expect(updates).toContainEqual({ email: "new@example.com" });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/env", () => ({
  env: {
    SESSION_SECRET: "test_session_secret_that_is_long_enough_123",
    ADMIN_USERNAME: "admin",
    ADMIN_PASSWORD: "admin-password",
  },
}));

const store = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: () => ({
    get: (name: string) => (store.has(name) ? { value: store.get(name) } : undefined),
    set: (name: string, value: string) => store.set(name, value),
    delete: (name: string) => store.delete(name),
  }),
}));

let account: { passwordHash: string | null; sessionsRevokedAt: Date | null } | undefined;
const updateSet = vi.fn();
vi.mock("@/db", () => ({
  db: {
    query: { applications: { findFirst: vi.fn(async () => account) } },
    update: () => ({ set: (values: unknown) => ({ where: async () => updateSet(values) }) }),
  },
}));

import {
  decrypt,
  destroySession,
  encrypt,
  getSession,
  refreshSession,
  SESSION_ABSOLUTE_MAX_AGE_SECONDS,
  setSession,
} from "./session";
import { decryptAdmin, encryptAdmin, getAdminSession, setAdminSession } from "./admin-session";

const NID = "1200100412340";

describe("applicant session", () => {
  beforeEach(() => {
    store.clear();
    updateSet.mockClear();
    account = { passwordHash: "pbkdf2$210000$aa$bb", sessionsRevokedAt: null };
  });
  afterEach(() => vi.useRealTimers());

  it("accepts a session made with the current password hash", async () => {
    await setSession({ nationalId: NID, passwordHash: account!.passwordHash });
    expect(await getSession()).toEqual({ nationalId: NID });
  });

  it("ends every session once the password hash changes, whoever changed it", async () => {
    await setSession({ nationalId: NID, passwordHash: account!.passwordHash });
    account = { passwordHash: "pbkdf2$210000$cc$dd", sessionsRevokedAt: null };
    expect(await getSession()).toBeNull();
  });

  it("logout revokes copies of the cookie", async () => {
    await setSession({ nationalId: NID, passwordHash: account!.passwordHash });
    const copied = store.get("dpst_session")!;
    await destroySession();
    expect(updateSet).toHaveBeenCalledWith({ sessionsRevokedAt: expect.any(Date) });
    account!.sessionsRevokedAt = updateSet.mock.calls[0][0].sessionsRevokedAt;

    store.set("dpst_session", copied);
    expect(await getSession()).toBeNull();
  });

  it("rejects tokens without the password fingerprint (old format)", async () => {
    store.set("dpst_session", encrypt(JSON.stringify({ nationalId: NID })));
    expect(await getSession()).toBeNull();
  });

  it("has a hard maximum age that refreshing does not extend", async () => {
    vi.useFakeTimers();
    await setSession({ nationalId: NID, passwordHash: account!.passwordHash });
    vi.advanceTimersByTime((SESSION_ABSOLUTE_MAX_AGE_SECONDS - 60) * 1000);
    await refreshSession({ nationalId: NID });
    expect(await getSession()).toEqual({ nationalId: NID });
    vi.advanceTimersByTime(120 * 1000);
    expect(await getSession()).toBeNull();
  });
});

describe("AES-GCM tokens", () => {
  it("rejects a truncated auth tag", () => {
    for (const [enc, dec] of [
      [encrypt, decrypt],
      [encryptAdmin, decryptAdmin],
    ] as const) {
      const token = JSON.parse(enc("hello"));
      expect(dec(JSON.stringify(token))).toBe("hello");
      const truncated = JSON.stringify({ ...token, t: token.t.slice(0, 8) }); // 4-byte tag
      expect(() => dec(truncated)).toThrow();
    }
  });
});

describe("admin session", () => {
  beforeEach(() => store.clear());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("stops after 8 hours even while active", async () => {
    vi.useFakeTimers();
    await setAdminSession({ username: "admin", role: "admin" });
    for (let i = 0; i < 16; i++) {
      vi.advanceTimersByTime(30 * 60 * 1000);
      expect(await getAdminSession()).not.toBeNull();
    }
    vi.advanceTimersByTime(30 * 60 * 1000);
    expect(await getAdminSession()).toBeNull();
  });

  it("is revoked by changing ADMIN_SESSION_VERSION", async () => {
    await setAdminSession({ username: "admin", role: "admin" });
    expect(await getAdminSession()).not.toBeNull();
    vi.stubEnv("ADMIN_SESSION_VERSION", "2");
    expect(await getAdminSession()).toBeNull();
  });
});

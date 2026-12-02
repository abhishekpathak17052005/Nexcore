import { afterEach, describe, expect, it, vi } from "vitest";
import { getSessionCookieOptions } from "./core/cookies";
import { session } from "./core/session";
import { COOKIE_NAME } from "../shared/const";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Session and cookie security", () => {
  it("uses a distinct secure app cookie", () => {
    expect(COOKIE_NAME).not.toBe("app_session_id");
    expect(
      getSessionCookieOptions({ protocol: "http", headers: {} } as never)
    ).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: "none",
    });
  });

  it("binds signed session tokens to the configured appId and accepts an empty display name", async () => {
    vi.stubEnv("APP_ID", "project-test");
    vi.stubEnv("SESSION_SECRET", "unit-test-signing-key-never-deployed");
    const token = await session.signSession({
      openId: "user-test",
      appId: "project-test",
      name: "",
    });
    expect(await session.verifySession(token)).toMatchObject({
      openId: "user-test",
    });
    vi.stubEnv("APP_ID", "different-project");
    expect(await session.verifySession(token)).toBeNull();
  });
});

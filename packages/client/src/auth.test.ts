import { describe, expect, it, vi } from "vitest";
import { UserRole } from "@nepchat/types";
import { createAuthApi } from "./auth.js";
import type { ApiClientCore } from "./create-api-client.js";

function mockCore(): ApiClientCore {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    raw: {} as ApiClientCore["raw"],
  };
}

const AUTH_USER = {
  id: "user-1",
  role: UserRole.Member,
  nickname: "Test User",
  languagePref: null,
  allowFollow: true,
};

describe("createAuthApi.me", () => {
  it("returns the user result directly without attempting a refresh", async () => {
    const core = mockCore();
    vi.mocked(core.get).mockResolvedValue({ kind: "USER", user: AUTH_USER });

    const auth = createAuthApi(core);
    const result = await auth.me();

    expect(result).toEqual({ kind: "USER", user: AUTH_USER });
    expect(core.post).not.toHaveBeenCalled();
    expect(core.get).toHaveBeenCalledTimes(1);
  });

  it("retries once as a real user after a silent refresh succeeds", async () => {
    const core = mockCore();
    vi.mocked(core.get)
      .mockResolvedValueOnce({ kind: "GUEST", user: null })
      .mockResolvedValueOnce({ kind: "USER", user: AUTH_USER });
    vi.mocked(core.post).mockResolvedValue({ refreshed: true });

    const auth = createAuthApi(core);
    const result = await auth.me();

    expect(result).toEqual({ kind: "USER", user: AUTH_USER });
    expect(core.post).toHaveBeenCalledWith("/auth/session/refresh");
    expect(core.get).toHaveBeenCalledTimes(2);
  });

  it("returns the guest result when there is no session to refresh", async () => {
    const core = mockCore();
    vi.mocked(core.get).mockResolvedValue({ kind: "GUEST", user: null });
    vi.mocked(core.post).mockRejectedValue(new Error("no refresh token"));

    const auth = createAuthApi(core);
    const result = await auth.me();

    expect(result).toEqual({ kind: "GUEST", user: null });
    expect(core.get).toHaveBeenCalledTimes(1);
  });
});

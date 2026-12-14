import { afterEach, describe, expect, it, vi } from "vitest";

describe("getIceServers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("issues a self-hosted TURN credential and prefers P2P by default", async () => {
    const { getIceServers } = await import("./ice-config.js");

    const payload = await getIceServers("participant-1");

    expect(payload.relayOnly).toBe(false);
    expect(payload.iceServers).toHaveLength(2);
    const turnEntry = payload.iceServers.at(1);
    expect(turnEntry).toBeDefined();
    expect(turnEntry?.username).toMatch(/^\d+:participant-1$/);
    expect(turnEntry?.credential).toBeTruthy();
  });

  it("forces relay when FEATURE_FORCE_TURN_RELAY is set", async () => {
    vi.stubEnv("FEATURE_FORCE_TURN_RELAY", "true");

    const { getIceServers } = await import("./ice-config.js");
    const payload = await getIceServers("participant-1");

    expect(payload.relayOnly).toBe(true);
  });

  it("fetches credentials from Metered's API when TURN_PROVIDER=metered", async () => {
    vi.stubEnv("TURN_PROVIDER", "metered");
    vi.stubEnv("METERED_APP_NAME", "test-app");
    vi.stubEnv("METERED_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ urls: "turn:test-app.metered.live:80", username: "u", credential: "c" }],
    });
    vi.stubGlobal("fetch", fetchMock);

    const { getIceServers } = await import("./ice-config.js");
    const payload = await getIceServers("participant-1");

    expect(payload.iceServers).toEqual([
      { urls: "turn:test-app.metered.live:80", username: "u", credential: "c" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://test-app.metered.live/api/v1/turn/credentials?apiKey=test-key",
      expect.anything(),
    );
  });

  it("falls back to STUN-only on a Metered request failure when P2P is allowed", async () => {
    vi.stubEnv("TURN_PROVIDER", "metered");
    vi.stubEnv("METERED_APP_NAME", "test-app");
    vi.stubEnv("METERED_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));

    const { getIceServers } = await import("./ice-config.js");
    const payload = await getIceServers("participant-1");

    expect(payload.relayOnly).toBe(false);
    expect(payload.iceServers).toEqual([{ urls: ["stun:stun.l.google.com:19302"] }]);
  });

  it("fails closed to an empty ICE server list on a Metered failure when relay is forced", async () => {
    vi.stubEnv("TURN_PROVIDER", "metered");
    vi.stubEnv("METERED_APP_NAME", "test-app");
    vi.stubEnv("METERED_API_KEY", "test-key");
    vi.stubEnv("FEATURE_FORCE_TURN_RELAY", "true");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));

    const { getIceServers } = await import("./ice-config.js");
    const payload = await getIceServers("participant-1");

    expect(payload.iceServers).toEqual([]);
    expect(payload.relayOnly).toBe(true);
  });
});

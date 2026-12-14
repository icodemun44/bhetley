import { describe, expect, it, vi } from "vitest";
import axios, { type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { ApiRequestError } from "./api-error.js";
import { createApiClient } from "./create-api-client.js";

const BASE_URL = "http://api.test";

function envelope(data: unknown) {
  return { data, error: null };
}

function errorEnvelope(code: string, message: string) {
  return { data: null, error: { code, message } };
}

function adapterResponse(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown,
): Promise<AxiosResponse> {
  if (status >= 400) {
    return Promise.reject(
      new axios.AxiosError(`Request failed with status ${status}`, undefined, config, undefined, {
        status,
        statusText: "",
        headers: {},
        config,
        data,
      } as AxiosResponse),
    );
  }
  return Promise.resolve({ status, statusText: "OK", headers: {}, config, data } as AxiosResponse);
}

describe("createApiClient", () => {
  it("unwraps the response envelope into plain data", async () => {
    const client = createApiClient({ baseUrl: BASE_URL });
    vi.spyOn(client.raw, "get").mockResolvedValue({
      status: 200,
      data: { data: { status: "ok" }, error: null },
    });

    await expect(client.get<{ status: string }>("/healthz")).resolves.toEqual({
      status: "ok",
    });
  });

  it("throws ApiRequestError when the envelope carries an error", async () => {
    const client = createApiClient({ baseUrl: BASE_URL });
    vi.spyOn(client.raw, "get").mockResolvedValue({
      status: 200,
      data: {
        data: null,
        error: { code: "NOT_FOUND", message: "Not found" },
      },
    });

    await expect(client.get("/missing")).rejects.toBeInstanceOf(ApiRequestError);
  });

  it("refreshes the session once and retries the original request after a 401", async () => {
    const client = createApiClient({ baseUrl: BASE_URL });
    let followAttempts = 0;
    let refreshAttempts = 0;

    client.raw.defaults.adapter = (config: InternalAxiosRequestConfig) => {
      if (config.url === "/social/follow/x") {
        followAttempts += 1;
        if (followAttempts === 1) {
          return adapterResponse(config, 401, errorEnvelope("UNAUTHORIZED", "Session expired"));
        }
        return adapterResponse(config, 200, envelope({ ok: true }));
      }
      if (config.url === "/auth/session/refresh") {
        refreshAttempts += 1;
        return adapterResponse(config, 200, envelope({ refreshed: true }));
      }
      return Promise.reject(new Error(`unexpected request to ${String(config.url)}`));
    };

    await expect(client.post("/social/follow/x")).resolves.toEqual({ ok: true });
    expect(followAttempts).toBe(2);
    expect(refreshAttempts).toBe(1);
  });

  it("propagates the original error when the silent refresh also fails", async () => {
    const client = createApiClient({ baseUrl: BASE_URL });

    client.raw.defaults.adapter = (config: InternalAxiosRequestConfig) => {
      if (config.url === "/social/follow/x") {
        return adapterResponse(config, 401, errorEnvelope("UNAUTHORIZED", "Session expired"));
      }
      if (config.url === "/auth/session/refresh") {
        return adapterResponse(config, 401, errorEnvelope("UNAUTHORIZED", "No refresh token"));
      }
      return Promise.reject(new Error(`unexpected request to ${String(config.url)}`));
    };

    await expect(client.post("/social/follow/x")).rejects.toBeInstanceOf(ApiRequestError);
  });

  it("does not attempt a refresh when the refresh endpoint itself returns 401", async () => {
    const client = createApiClient({ baseUrl: BASE_URL });
    let refreshAttempts = 0;

    client.raw.defaults.adapter = (config: InternalAxiosRequestConfig) => {
      if (config.url === "/auth/session/refresh") {
        refreshAttempts += 1;
        return adapterResponse(config, 401, errorEnvelope("UNAUTHORIZED", "No refresh token"));
      }
      return Promise.reject(new Error(`unexpected request to ${String(config.url)}`));
    };

    await expect(client.post("/auth/session/refresh")).rejects.toBeInstanceOf(ApiRequestError);
    expect(refreshAttempts).toBe(1);
  });

  it("coalesces concurrent 401s into a single refresh call", async () => {
    const client = createApiClient({ baseUrl: BASE_URL });
    let refreshAttempts = 0;
    const followAttempts: Record<"a" | "b", number> = { a: 0, b: 0 };

    client.raw.defaults.adapter = (config: InternalAxiosRequestConfig) => {
      const key =
        config.url === "/social/follow/a" ? "a" : config.url === "/social/follow/b" ? "b" : null;
      if (key) {
        followAttempts[key] += 1;
        if (followAttempts[key] === 1) {
          return adapterResponse(config, 401, errorEnvelope("UNAUTHORIZED", "Session expired"));
        }
        return adapterResponse(config, 200, envelope({ ok: true }));
      }
      if (config.url === "/auth/session/refresh") {
        refreshAttempts += 1;
        return adapterResponse(config, 200, envelope({ refreshed: true }));
      }
      return Promise.reject(new Error(`unexpected request to ${String(config.url)}`));
    };

    const [a, b] = await Promise.all([
      client.post("/social/follow/a"),
      client.post("/social/follow/b"),
    ]);

    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: true });
    expect(refreshAttempts).toBe(1);
  });
});

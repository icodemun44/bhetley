import { describe, expect, it, vi } from "vitest";
import { ApiRequestError } from "./api-error.js";
import { createApiClient } from "./create-api-client.js";

const BASE_URL = "http://api.test";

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
});

import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";

const app = createApp();

describe("GET /healthz", () => {
  it("returns ok inside the response envelope", async () => {
    const response = await request(app).get("/healthz");

    expect(response.status).toBe(200);
    expect(response.body.error).toBeNull();
    expect(response.body.data.status).toBe("ok");
  });
});

describe("unknown routes", () => {
  it("returns a NOT_FOUND envelope rather than express html", async () => {
    const response = await request(app).get("/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body.data).toBeNull();
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

import { describe, expect, it } from "vitest";
import { envOrDefault } from "./env.js";

describe("envOrDefault", () => {
  it("returns the value when it is set to a non-empty string", () => {
    expect(envOrDefault("https://example.com", "http://localhost:3000")).toBe(
      "https://example.com",
    );
  });

  it("returns the fallback when the value is undefined", () => {
    expect(envOrDefault(undefined, "http://localhost:3000")).toBe("http://localhost:3000");
  });

  it("returns the fallback when the value is an empty string", () => {
    expect(envOrDefault("", "http://localhost:3000")).toBe("http://localhost:3000");
  });
});

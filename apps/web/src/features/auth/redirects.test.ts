import { describe, expect, it } from "vitest";
import { getSafeRedirect } from "./redirects.js";

describe("getSafeRedirect", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/", "/"],
    [null, "/"],
    [undefined, "/"],
    ["", "/"],
  ])("allows a genuine internal path %s", (input, expected) => {
    expect(getSafeRedirect(input)).toBe(expected);
  });

  it.each([
    ["//evil.com", "protocol-relative"],
    ["/\\evil.com", "backslash host escape"],
    ["/\t/evil.com", "tab-normalized host escape"],
    ["/\n/evil.com", "newline-normalized host escape"],
    ["https://evil.com", "absolute url"],
    ["evil.com", "no leading slash"],
  ])("rejects %s (%s)", (input) => {
    expect(getSafeRedirect(input)).toBe("/");
  });
});

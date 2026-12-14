import { describe, expect, it } from "vitest";
import { UserRole } from "@nepchat/types";
import type { AuthUser } from "@nepchat/client";
import { getDefaultRouteForUser, getSafeRedirect } from "./redirects.js";

function userWithRole(role: UserRole): AuthUser {
  return { id: "user-1", role, nickname: null, languagePref: null, allowFollow: true };
}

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

describe("getDefaultRouteForUser", () => {
  it("sends a member to the app root", () => {
    expect(getDefaultRouteForUser(userWithRole(UserRole.Member))).toBe("/");
  });

  it("sends an admin to the admin app", () => {
    expect(getDefaultRouteForUser(userWithRole(UserRole.Admin))).not.toBe("/");
  });

  it("sends a super admin to the admin app too", () => {
    expect(getDefaultRouteForUser(userWithRole(UserRole.SuperAdmin))).toBe(
      getDefaultRouteForUser(userWithRole(UserRole.Admin)),
    );
  });
});

import { UserRole } from "@nepchat/types";
import { envOrDefault } from "@nepchat/utils";
import type { AuthUser } from "@nepchat/client";

const DEFAULT_ADMIN_URL = "http://localhost:5173";

export function getAdminUrl(): string {
  return envOrDefault(process.env.NEXT_PUBLIC_ADMIN_URL, DEFAULT_ADMIN_URL);
}

export function getDefaultRouteForUser(user: AuthUser): string {
  const isAdmin = user.role === UserRole.Admin || user.role === UserRole.SuperAdmin;
  return isAdmin ? getAdminUrl() : "/";
}

export function getSafeRedirect(requested: string | null | undefined): string {
  if (!requested) return "/";
  if (requested.includes("\\")) return "/";
  if (!requested.startsWith("/") || requested.startsWith("//")) return "/";

  try {
    const resolved = new URL(requested, "http://internal.invalid");
    if (resolved.origin !== "http://internal.invalid") return "/";
  } catch {
    return "/";
  }

  return requested;
}

import { env, isProduction } from "../config/env.js";

const CLOUDFLARE_COUNTRY_HEADER = "cf-ipcountry";
const UNKNOWN_COUNTRY_CODE = "XX";

export function resolveRequestCountryCode(headers: Record<string, unknown>): string | null {
  const header = headers[CLOUDFLARE_COUNTRY_HEADER];
  if (
    typeof header === "string" &&
    header.length === 2 &&
    header.toUpperCase() !== UNKNOWN_COUNTRY_CODE
  ) {
    return header.toUpperCase();
  }

  return isProduction ? null : env.DEV_ASSUMED_COUNTRY_CODE;
}

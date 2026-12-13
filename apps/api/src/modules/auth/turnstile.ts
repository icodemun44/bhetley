import { TURNSTILE_ALWAYS_PASS_TEST_SECRET, env } from "../../shared/config/env.js";
import { logger } from "../../shared/logger.js";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

interface TurnstileResponse {
  success: boolean;
}

export async function verifyTurnstileToken(token: string, remoteIp: string): Promise<boolean> {
  if (env.TURNSTILE_SECRET_KEY === TURNSTILE_ALWAYS_PASS_TEST_SECRET) return true;

  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token,
    remoteip: remoteIp,
  });

  try {
    const response = await fetch(VERIFY_URL, { method: "POST", body });
    const result = (await response.json()) as TurnstileResponse;
    return result.success;
  } catch (error) {
    logger.error({ err: error }, "turnstile verification request failed");
    return false;
  }
}

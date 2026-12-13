import { OtpProvider as OtpProviderName, env } from "../../shared/config/env.js";
import { logger } from "../../shared/logger.js";
import { AppError } from "../../shared/errors/app-error.js";

export interface OtpProvider {
  sendOtp(phoneE164: string, code: string): Promise<void>;
}

const mockSentCodes = new Map<string, string>();

export function getLastMockOtpCode(phoneE164: string): string | undefined {
  return mockSentCodes.get(phoneE164);
}

class MockOtpProvider implements OtpProvider {
  async sendOtp(phoneE164: string, code: string): Promise<void> {
    mockSentCodes.set(phoneE164, code);
    logger.info({ phoneE164, mockOtpCode: code }, "mock otp provider: would send sms");
  }
}

const SPARROW_SEND_URL = "https://api.sparrowsms.com/v2/sms/";

class SparrowSmsProvider implements OtpProvider {
  constructor(private readonly apiToken: string) {}

  async sendOtp(phoneE164: string, code: string): Promise<void> {
    const to = phoneE164.replace(/^\+977/, "");
    const message = `Your NepChat verification code is ${code}. It expires in a few minutes.`;

    const response = await fetch(SPARROW_SEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: this.apiToken, from: "NepChat", to, text: message }),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error({ status: response.status, body }, "sparrow sms send failed");
      throw new AppError(
        "PROVIDER_UNAVAILABLE",
        "Could not send the verification code. Try again shortly",
      );
    }
  }
}

let cachedProvider: OtpProvider | null = null;

export function getOtpProvider(): OtpProvider {
  if (cachedProvider) return cachedProvider;

  cachedProvider =
    env.OTP_PROVIDER === OtpProviderName.Sparrow && env.SPARROW_API_TOKEN
      ? new SparrowSmsProvider(env.SPARROW_API_TOKEN)
      : new MockOtpProvider();

  return cachedProvider;
}

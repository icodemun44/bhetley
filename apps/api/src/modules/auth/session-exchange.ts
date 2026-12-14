import { generateOpaqueToken } from "@nepchat/utils";

const EXCHANGE_CODE_TTL_MS = 60_000;

interface ExchangeEntry {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

const pendingExchanges = new Map<string, ExchangeEntry>();

function sweepExpired(now: number): void {
  for (const [code, entry] of pendingExchanges) {
    if (entry.expiresAt <= now) pendingExchanges.delete(code);
  }
}

export function createExchangeCode(accessToken: string, refreshToken: string): string {
  const now = Date.now();
  sweepExpired(now);

  const code = generateOpaqueToken();
  pendingExchanges.set(code, { accessToken, refreshToken, expiresAt: now + EXCHANGE_CODE_TTL_MS });
  return code;
}

export function redeemExchangeCode(
  code: string,
): { accessToken: string; refreshToken: string } | null {
  const entry = pendingExchanges.get(code);
  pendingExchanges.delete(code);
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return { accessToken: entry.accessToken, refreshToken: entry.refreshToken };
}

import { createHmac, timingSafeEqual } from "node:crypto";

export function signHmacSha256(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload, "utf8").digest("base64");
}

export function verifyHmacSha256(payload: string, signature: string, secret: string): boolean {
  const expected = Buffer.from(signHmacSha256(payload, secret));
  const provided = Buffer.from(signature);

  if (expected.length !== provided.length) return false;
  return timingSafeEqual(expected, provided);
}

function hmacHex(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value, "utf8").digest("hex");
}

export function hashOtpCode(code: string, secret: string): string {
  return hmacHex(code, secret);
}

export function hashForLookup(value: string, secret: string): string {
  return hmacHex(value, secret);
}

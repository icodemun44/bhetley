import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";

const AES_ALGORITHM = "aes-256-gcm";
const AES_KEY_BYTES = 32;
const AES_IV_BYTES = 12;

export class InvalidEncryptionKeyError extends Error {
  constructor() {
    super(`Encryption key must decode to exactly ${AES_KEY_BYTES} bytes`);
    this.name = "InvalidEncryptionKeyError";
  }
}

function decodeKey(keyBase64: string): Buffer {
  const key = Buffer.from(keyBase64, "base64");
  if (key.byteLength !== AES_KEY_BYTES) throw new InvalidEncryptionKeyError();
  return key;
}

export function encryptWithKey(plaintext: string, keyBase64: string): string {
  const key = decodeKey(keyBase64);
  const iv = randomBytes(AES_IV_BYTES);
  const cipher = createCipheriv(AES_ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, ciphertext]).toString("base64");
}

export function decryptWithKey(payloadBase64: string, keyBase64: string): string {
  const key = decodeKey(keyBase64);
  const payload = Buffer.from(payloadBase64, "base64");
  const iv = payload.subarray(0, AES_IV_BYTES);
  const authTag = payload.subarray(AES_IV_BYTES, AES_IV_BYTES + 16);
  const ciphertext = payload.subarray(AES_IV_BYTES + 16);

  const decipher = createDecipheriv(AES_ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}

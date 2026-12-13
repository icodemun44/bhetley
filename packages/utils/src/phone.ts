const NEPAL_COUNTRY_CODE = "977";
const NEPAL_MOBILE_PREFIXES = ["97", "98"] as const;
const NEPAL_SUBSCRIBER_LENGTH = 10;

const NON_DIGITS = /\D+/g;

export class InvalidNepalPhoneError extends Error {
  constructor(input: string) {
    super(`Not a valid Nepali mobile number: ${input}`);
    this.name = "InvalidNepalPhoneError";
  }
}

function stripToDigits(input: string): string {
  return input.replace(NON_DIGITS, "");
}

function toSubscriberNumber(input: string): string | null {
  let digits = stripToDigits(input);

  if (digits.startsWith("00" + NEPAL_COUNTRY_CODE)) {
    digits = digits.slice(2 + NEPAL_COUNTRY_CODE.length);
  } else if (digits.startsWith(NEPAL_COUNTRY_CODE)) {
    digits = digits.slice(NEPAL_COUNTRY_CODE.length);
  }

  if (digits.length !== NEPAL_SUBSCRIBER_LENGTH) return null;

  const prefix = digits.slice(0, 2);
  const isMobilePrefix = NEPAL_MOBILE_PREFIXES.some((allowed) => allowed === prefix);
  if (!isMobilePrefix) return null;

  return digits;
}

export function isNepalMobileNumber(input: string): boolean {
  return toSubscriberNumber(input) !== null;
}

export function normalizeNepalPhone(input: string): string {
  const subscriber = toSubscriberNumber(input);
  if (subscriber === null) throw new InvalidNepalPhoneError(input);
  return `+${NEPAL_COUNTRY_CODE}${subscriber}`;
}

export function maskNepalPhone(e164: string): string {
  const subscriber = toSubscriberNumber(e164);
  if (subscriber === null) throw new InvalidNepalPhoneError(e164);
  return `+${NEPAL_COUNTRY_CODE}${subscriber.slice(0, 2)}****${subscriber.slice(-2)}`;
}

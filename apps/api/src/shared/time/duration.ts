const DURATION_PATTERN = /^(\d+)(s|m|h|d)$/;

export class InvalidDurationError extends Error {
  constructor(input: string) {
    super(`Invalid duration "${input}" - expected a number followed by s, m, h, or d`);
    this.name = "InvalidDurationError";
  }
}

function unitToMs(unit: string): number {
  switch (unit) {
    case "s":
      return 1000;
    case "m":
      return 60_000;
    case "h":
      return 3_600_000;
    case "d":
      return 86_400_000;
    default:
      throw new InvalidDurationError(unit);
  }
}

export function parseDurationToMs(input: string): number {
  const match = DURATION_PATTERN.exec(input.trim());
  if (!match) throw new InvalidDurationError(input);

  const [, amount, unit] = match;
  return Number(amount) * unitToMs(unit ?? "");
}

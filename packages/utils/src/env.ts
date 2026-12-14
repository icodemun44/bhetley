export function envOrDefault(value: string | undefined, fallback: string): string {
  return value !== undefined && value !== "" ? value : fallback;
}

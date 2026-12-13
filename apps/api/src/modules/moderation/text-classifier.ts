const FLAGGED_TERMS: readonly RegExp[] = [
  /\bcp\b/i,
  /child\s*porn/i,
  /under\s*age/i,
  /\brape\b/i,
  /kill\s*yourself/i,
  /\bkys\b/i,
];

export interface TextModerationResult {
  flagged: boolean;
  matchedTerm: string | null;
}

export function moderateText(text: string): TextModerationResult {
  for (const pattern of FLAGGED_TERMS) {
    if (pattern.test(text)) {
      return { flagged: true, matchedTerm: pattern.source };
    }
  }
  return { flagged: false, matchedTerm: null };
}

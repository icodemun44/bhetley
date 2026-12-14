export const REFERRAL_CODE_STORAGE_KEY = "bhetly_referral_code";

export function readStoredReferralCode(): string | null {
  try {
    return window.localStorage.getItem(REFERRAL_CODE_STORAGE_KEY);
  } catch {
    return null;
  }
}

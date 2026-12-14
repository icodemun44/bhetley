"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { REFERRAL_CODE_STORAGE_KEY } from "./referral-storage";

export function ReferralCapture() {
  const searchParams = useSearchParams();
  const ref = searchParams.get("ref");

  useEffect(() => {
    if (!ref) return;
    try {
      if (!window.localStorage.getItem(REFERRAL_CODE_STORAGE_KEY)) {
        window.localStorage.setItem(REFERRAL_CODE_STORAGE_KEY, ref);
      }
    } catch {
      return;
    }
  }, [ref]);

  return null;
}

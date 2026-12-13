"use client";

import { useState } from "react";
import { Checkbox, buttonVariants, cn } from "@nepchat/design-system";
import { API_BASE_URL } from "@/lib/api-client";
import { GoogleIcon } from "./GoogleIcon";

export interface GoogleSignInButtonProps {
  returnTo?: string;
  tosLabel: string;
  ageLabel: string;
  signInLabel: string;
}

export function GoogleSignInButton({
  returnTo,
  tosLabel,
  ageLabel,
  signInLabel,
}: GoogleSignInButtonProps) {
  const [tosAccepted, setTosAccepted] = useState(false);
  const [ageAttested, setAgeAttested] = useState(false);
  const canContinue = tosAccepted && ageAttested;

  const params = new URLSearchParams({
    tosAccepted: String(tosAccepted),
    ageAttested: String(ageAttested),
  });
  if (returnTo !== undefined) params.set("returnTo", returnTo);
  const googleSignInUrl = `${API_BASE_URL}/auth/google/start?${params.toString()}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <Checkbox
          label={tosLabel}
          checked={tosAccepted}
          onChange={(event) => setTosAccepted(event.target.checked)}
        />
        <Checkbox
          label={ageLabel}
          checked={ageAttested}
          onChange={(event) => setAgeAttested(event.target.checked)}
        />
      </div>
      <a
        href={googleSignInUrl}
        aria-disabled={!canContinue}
        className={cn(
          buttonVariants({ variant: "secondary", size: "lg" }),
          "w-full gap-3 aria-disabled:pointer-events-none aria-disabled:opacity-50",
        )}
        onClick={(event) => {
          if (!canContinue) event.preventDefault();
        }}
      >
        <GoogleIcon className="size-5" />
        {signInLabel}
      </a>
    </div>
  );
}

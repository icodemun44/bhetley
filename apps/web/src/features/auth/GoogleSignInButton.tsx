"use client";

import { useState } from "react";
import { Checkbox, buttonVariants, cn } from "@nepchat/design-system";
import { API_BASE_URL } from "@/lib/api-client";
import { GoogleIcon } from "./GoogleIcon";

export interface GoogleSignInButtonProps {
  returnTo?: string;
  tosLabel: string;
  signInLabel: string;
}

export function GoogleSignInButton({ returnTo, tosLabel, signInLabel }: GoogleSignInButtonProps) {
  const [tosAccepted, setTosAccepted] = useState(false);

  const params = new URLSearchParams({
    tosAccepted: String(tosAccepted),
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
      </div>
      <a
        href={googleSignInUrl}
        aria-disabled={!tosAccepted}
        className={cn(
          buttonVariants({ variant: "secondary", size: "lg" }),
          "w-full gap-3 border-[1.5px] border-border bg-card text-foreground shadow-none hover:bg-muted aria-disabled:pointer-events-none aria-disabled:opacity-55",
        )}
        onClick={(event) => {
          if (!tosAccepted) event.preventDefault();
        }}
      >
        <GoogleIcon className="size-5" />
        {signInLabel}
      </a>
    </div>
  );
}

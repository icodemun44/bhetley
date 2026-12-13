"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiRequestError } from "@nepchat/client";
import { Button, buttonVariants, cn, Form, Input } from "@nepchat/design-system";
import { API_BASE_URL, apiClient } from "@/lib/api-client";
import { TurnstileWidget } from "./TurnstileWidget";
import { getDefaultRouteForUser, getSafeRedirect } from "./redirects";

const LoginStep = {
  Phone: "PHONE",
  Code: "CODE",
} as const;
type LoginStep = (typeof LoginStep)[keyof typeof LoginStep];

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<LoginStep>(LoginStep.Phone);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [tosAccepted, setTosAccepted] = useState(false);
  const [ageAttested, setAgeAttested] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [googleTosAccepted, setGoogleTosAccepted] = useState(false);
  const [googleAgeAttested, setGoogleAgeAttested] = useState(false);

  const googleSignInUrl = `${API_BASE_URL}/auth/google/start?${new URLSearchParams({
    tosAccepted: String(googleTosAccepted),
    ageAttested: String(googleAgeAttested),
  }).toString()}`;
  const oauthFailed = searchParams.get("oauthError") === "1";

  async function handleSendOtp(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!turnstileToken) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.auth.sendOtp(phone, turnstileToken);
      setStep(LoginStep.Code);
    } catch (error) {
      setErrorMessage(error instanceof ApiRequestError ? error.message : "Something went wrong");
      phoneInputRef.current?.focus();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyOtp(event: React.FormEvent): Promise<void> {
    event.preventDefault();

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const result = await apiClient.auth.verifyOtp({
        phone,
        code,
        tosAccepted,
        ageAttested,
      });
      const destination = getSafeRedirect(searchParams.get("redirect"));
      router.push(destination === "/" ? getDefaultRouteForUser(result.user) : destination);
    } catch (error) {
      setErrorMessage(error instanceof ApiRequestError ? error.message : "Something went wrong");
      codeInputRef.current?.focus();
    } finally {
      setIsSubmitting(false);
    }
  }

  if (step === LoginStep.Phone) {
    return (
      <div className="flex flex-col gap-6">
        {oauthFailed && (
          <p className="text-sm text-destructive" aria-live="polite">
            Sign-in with Google didn't go through. Try again.
          </p>
        )}

        <Form onSubmit={(event) => void handleSendOtp(event)}>
          <Input
            ref={phoneInputRef}
            label="Phone number"
            type="tel"
            inputMode="tel"
            name="phone"
            autoComplete="tel"
            placeholder="e.g. 98XXXXXXXX"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            {...(errorMessage ? { error: errorMessage } : {})}
            required
          />
          <TurnstileWidget onToken={setTurnstileToken} />
          <Button type="submit" isLoading={isSubmitting} disabled={!turnstileToken}>
            {isSubmitting ? "Sending…" : "Send code"}
          </Button>
        </Form>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
          or
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-3">
          <label className="flex items-start gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={googleTosAccepted}
              onChange={(event) => setGoogleTosAccepted(event.target.checked)}
              className="mt-0.5 size-4 rounded border-input accent-primary"
            />
            I accept the Terms of Service
          </label>
          <label className="flex items-start gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={googleAgeAttested}
              onChange={(event) => setGoogleAgeAttested(event.target.checked)}
              className="mt-0.5 size-4 rounded border-input accent-primary"
            />
            I am 18 or older
          </label>
          <a
            href={googleSignInUrl}
            aria-disabled={!googleTosAccepted || !googleAgeAttested}
            className={cn(
              buttonVariants({ variant: "secondary" }),
              "aria-disabled:pointer-events-none aria-disabled:opacity-50",
            )}
            onClick={(event) => {
              if (!googleTosAccepted || !googleAgeAttested) event.preventDefault();
            }}
          >
            Continue with Google
          </a>
        </div>
      </div>
    );
  }

  return (
    <Form onSubmit={(event) => void handleVerifyOtp(event)}>
      <Input
        ref={codeInputRef}
        label="Verification code"
        inputMode="numeric"
        name="otp"
        autoComplete="one-time-code"
        spellCheck={false}
        placeholder="e.g. 123456"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        {...(errorMessage ? { error: errorMessage } : {})}
        required
      />
      <label className="flex items-start gap-2 text-sm text-muted-foreground">
        <input
          type="checkbox"
          checked={tosAccepted}
          onChange={(event) => setTosAccepted(event.target.checked)}
          className="mt-0.5 size-4 rounded border-input accent-primary"
        />
        I accept the Terms of Service
      </label>
      <label className="flex items-start gap-2 text-sm text-muted-foreground">
        <input
          type="checkbox"
          checked={ageAttested}
          onChange={(event) => setAgeAttested(event.target.checked)}
          className="mt-0.5 size-4 rounded border-input accent-primary"
        />
        I am 18 or older
      </label>
      <Button type="submit" isLoading={isSubmitting}>
        {isSubmitting ? "Verifying…" : "Verify"}
      </Button>
    </Form>
  );
}

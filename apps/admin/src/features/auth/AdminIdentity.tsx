import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { OAuthReturnApp, UserRole } from "@nepchat/types";
import type { AuthUser } from "@nepchat/client";
import { buttonVariants, cn, GoogleIcon, Spinner } from "@nepchat/design-system";
import { useApiClient } from "@nepchat/hooks";
import { API_BASE_URL } from "@/lib/api-client";

const WEB_URL = import.meta.env.VITE_WEB_URL ?? "http://localhost:3000";

const AdminIdentityContext = createContext<AuthUser | null>(null);

export function useAdminIdentity(): AuthUser {
  const identity = useContext(AdminIdentityContext);
  if (!identity) {
    throw new Error("useAdminIdentity must be used inside AdminGate");
  }
  return identity;
}

function isAdminRole(role: string): boolean {
  return role === UserRole.Admin || role === UserRole.SuperAdmin;
}

function googleSignInUrl(): string {
  const params = new URLSearchParams({
    tosAccepted: "true",
    returnApp: OAuthReturnApp.Admin,
  });
  return `${API_BASE_URL}/auth/google/start?${params.toString()}`;
}

function stripQueryParam(name: string): void {
  const params = new URLSearchParams(window.location.search);
  params.delete(name);
  const search = params.toString();
  window.history.replaceState({}, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
}

function useSessionExchange(): boolean {
  const apiClient = useApiClient();
  const [isExchanging, setIsExchanging] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).has("exchange");
  });

  useEffect(() => {
    if (!isExchanging) return;
    const code = new URLSearchParams(window.location.search).get("exchange");
    if (!code) {
      setIsExchanging(false);
      return;
    }

    let cancelled = false;
    void apiClient.auth
      .exchangeSession(code)
      .catch(() => {})
      .finally(() => {
        if (cancelled) return;
        stripQueryParam("exchange");
        setIsExchanging(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isExchanging, apiClient]);

  return isExchanging;
}

function CenteredScreen({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      {children}
    </div>
  );
}

function AdminLoginView() {
  const hasOAuthError =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).has("oauthError");

  return (
    <CenteredScreen>
      <h1 className="font-display text-2xl font-normal tracking-tight text-foreground">
        Bhetley Admin
      </h1>
      {hasOAuthError && (
        <p className="text-sm text-destructive">Sign-in failed. Please try again.</p>
      )}
      <a
        href={googleSignInUrl()}
        className={cn(
          buttonVariants({ variant: "secondary", size: "lg" }),
          "gap-3 border-[1.5px] border-border bg-card text-foreground shadow-none hover:bg-muted",
        )}
      >
        <GoogleIcon className="size-5" />
        Sign in with Google
      </a>
    </CenteredScreen>
  );
}

function AdminAccessDeniedView({ user }: { user: AuthUser }) {
  return (
    <CenteredScreen>
      <h1 className="font-display text-2xl font-normal tracking-tight text-foreground">
        No admin access
      </h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        {user.nickname ?? "This account"} isn&apos;t set up as an admin. Ask an existing admin to
        grant access, then sign in again.
      </p>
      <a href={WEB_URL} className={cn(buttonVariants({ variant: "ghost" }))}>
        Back to Bhetley
      </a>
    </CenteredScreen>
  );
}

export function AdminGate({ children }: { children: ReactNode }) {
  const apiClient = useApiClient();
  const isExchanging = useSessionExchange();

  const meQuery = useQuery({
    queryKey: ["admin-me"],
    queryFn: () => apiClient.auth.me(),
    retry: false,
    enabled: !isExchanging,
  });

  if (isExchanging || meQuery.isPending) {
    return (
      <CenteredScreen>
        <Spinner />
      </CenteredScreen>
    );
  }

  const user = meQuery.data?.user ?? null;

  if (meQuery.isError || !user) {
    return <AdminLoginView />;
  }

  if (!isAdminRole(user.role)) {
    return <AdminAccessDeniedView user={user} />;
  }

  return <AdminIdentityContext.Provider value={user}>{children}</AdminIdentityContext.Provider>;
}

import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserRole } from "@nepchat/types";
import type { AuthUser } from "@nepchat/client";
import { Spinner } from "@nepchat/design-system";
import { useApiClient } from "@nepchat/hooks";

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

export function AdminGate({ children }: { children: ReactNode }) {
  const apiClient = useApiClient();

  const meQuery = useQuery({
    queryKey: ["admin-me"],
    queryFn: () => apiClient.auth.me(),
    retry: false,
  });

  if (meQuery.isPending) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const user = meQuery.data?.user ?? null;

  if (meQuery.isError || !user || !isAdminRole(user.role)) {
    if (typeof window !== "undefined") {
      window.location.href = WEB_URL;
    }
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return <AdminIdentityContext.Provider value={user}>{children}</AdminIdentityContext.Provider>;
}

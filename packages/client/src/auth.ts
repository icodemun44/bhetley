import { ParticipantKind, type UserRole } from "@nepchat/types";
import type { ApiClientCore } from "./create-api-client.js";

export interface AuthUser {
  id: string;
  role: UserRole;
  nickname: string | null;
  languagePref: string | null;
  allowFollow: boolean;
}

export interface MeResult {
  kind: ParticipantKind;
  user: AuthUser | null;
}

export interface UpdateProfileInput {
  nickname?: string;
  allowFollow?: boolean;
}

export function createAuthApi(client: ApiClientCore) {
  function refreshSession() {
    return client.post<{ refreshed: boolean }>("/auth/session/refresh");
  }

  return {
    refreshSession,
    exchangeSession(code: string) {
      return client.post<{ exchanged: boolean }>("/auth/session/exchange", { code });
    },
    logout() {
      return client.post<{ loggedOut: boolean }>("/auth/session/logout");
    },
    async me() {
      const result = await client.get<MeResult>("/auth/me");
      if (result.kind !== ParticipantKind.Guest) return result;

      try {
        await refreshSession();
      } catch {
        return result;
      }
      return client.get<MeResult>("/auth/me");
    },
    updateProfile(input: UpdateProfileInput) {
      return client.patch<MeResult>("/auth/me", input);
    },
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;

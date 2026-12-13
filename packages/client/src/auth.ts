import type { ParticipantKind, UserRole } from "@nepchat/types";
import type { ApiClientCore } from "./create-api-client.js";

export interface AuthUser {
  id: string;
  role: UserRole;
  nickname: string | null;
  languagePref: string | null;
}

export interface MeResult {
  kind: ParticipantKind;
  user: AuthUser | null;
}

export interface VerifyOtpResult {
  user: AuthUser;
}

export function createAuthApi(client: ApiClientCore) {
  return {
    sendOtp(phone: string, turnstileToken: string) {
      return client.post<{ sent: boolean }>("/auth/otp/send", { phone, turnstileToken });
    },
    verifyOtp(input: {
      phone: string;
      code: string;
      tosAccepted?: boolean;
      ageAttested?: boolean;
    }) {
      return client.post<VerifyOtpResult>("/auth/otp/verify", input);
    },
    refreshSession() {
      return client.post<{ refreshed: boolean }>("/auth/session/refresh");
    },
    logout() {
      return client.post<{ loggedOut: boolean }>("/auth/session/logout");
    },
    me() {
      return client.get<MeResult>("/auth/me");
    },
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;

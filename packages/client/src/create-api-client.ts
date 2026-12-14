import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { ApiErrorCode, type ApiResponse } from "@bhetly/types";
import { ApiRequestError, isApiErrorBody } from "./api-error.js";
import { createAuthApi, type AuthApi } from "./auth.js";
import { createChatHistoryApi, type ChatHistoryApi } from "./chat-history.js";
import { createUsageApi, type UsageApi } from "./usage.js";
import { createSocialApi, type SocialApi } from "./social.js";
import { createPaymentsApi, type PaymentsApi } from "./payments.js";
import { createCoinsApi, type CoinsApi } from "./coins.js";
import { createAdminApi, type AdminApi } from "./admin.js";
import { createAdminAnalyticsApi, type AdminAnalyticsApi } from "./admin-analytics.js";
import {
  createQuestsApi,
  createQuestsAdminApi,
  type QuestsApi,
  type QuestsAdminApi,
} from "./quests.js";
import { createReferralsApi, type ReferralsApi } from "./referrals.js";

const REQUEST_TIMEOUT_MS = 15_000;
const SESSION_REFRESH_PATH = "/auth/session/refresh";

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retriedAfterRefresh?: boolean;
}

export interface ApiClientOptions {
  baseUrl: string;
  onUnauthorized?: () => void;
}

export interface ApiClientCore {
  get<TData>(path: string, params?: Record<string, string>): Promise<TData>;
  post<TData>(path: string, body?: unknown): Promise<TData>;
  patch<TData>(path: string, body?: unknown): Promise<TData>;
  delete<TData>(path: string): Promise<TData>;
  raw: AxiosInstance;
}

export interface ApiClient extends ApiClientCore {
  auth: AuthApi;
  usage: UsageApi;
  social: SocialApi;
  payments: PaymentsApi;
  coins: CoinsApi;
  admin: AdminApi;
  adminAnalytics: AdminAnalyticsApi;
  chatHistory: ChatHistoryApi;
  quests: QuestsApi;
  questsAdmin: QuestsAdminApi;
  referrals: ReferralsApi;
}

function unwrap<TData>(payload: ApiResponse<TData>, status: number): TData {
  if (payload.error !== null) throw new ApiRequestError(payload.error, status);
  return payload.data;
}

export function createApiClient({ baseUrl, onUnauthorized }: ApiClientOptions): ApiClient {
  const instance = axios.create({
    baseURL: baseUrl,
    timeout: REQUEST_TIMEOUT_MS,
    withCredentials: true,
    headers: { "Content-Type": "application/json" },
  });

  let inFlightRefresh: Promise<boolean> | null = null;
  function refreshSessionOnce(): Promise<boolean> {
    if (!inFlightRefresh) {
      inFlightRefresh = instance
        .post(SESSION_REFRESH_PATH)
        .then(() => true)
        .catch(() => false)
        .finally(() => {
          inFlightRefresh = null;
        });
    }
    return inFlightRefresh;
  }

  instance.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      if (!axios.isAxiosError(error)) throw error;

      const status = error.response?.status ?? 0;
      const body = error.response?.data as { error?: unknown } | undefined;
      const config = error.config as RetriableRequestConfig | undefined;

      if (
        status === 401 &&
        config &&
        !config._retriedAfterRefresh &&
        config.url !== SESSION_REFRESH_PATH
      ) {
        const refreshed = await refreshSessionOnce();
        if (refreshed) {
          config._retriedAfterRefresh = true;
          return instance.request(config);
        }
      }

      if (body !== undefined && isApiErrorBody(body.error)) {
        const apiError = new ApiRequestError(body.error, status);
        if (apiError.isAuthError) onUnauthorized?.();
        throw apiError;
      }

      throw new ApiRequestError(
        {
          code: ApiErrorCode.ProviderUnavailable,
          message: "Could not reach the server. Check your connection and try again",
        },
        status,
      );
    },
  );

  const core: ApiClientCore = {
    async get<TData>(path: string, params?: Record<string, string>): Promise<TData> {
      const response = await instance.get<ApiResponse<TData>>(path, { params });
      return unwrap(response.data, response.status);
    },
    async post<TData>(path: string, body?: unknown): Promise<TData> {
      const response = await instance.post<ApiResponse<TData>>(path, body);
      return unwrap(response.data, response.status);
    },
    async patch<TData>(path: string, body?: unknown): Promise<TData> {
      const response = await instance.patch<ApiResponse<TData>>(path, body);
      return unwrap(response.data, response.status);
    },
    async delete<TData>(path: string): Promise<TData> {
      const response = await instance.delete<ApiResponse<TData>>(path);
      return unwrap(response.data, response.status);
    },
    raw: instance,
  };

  return {
    ...core,
    auth: createAuthApi(core),
    usage: createUsageApi(core),
    social: createSocialApi(core),
    payments: createPaymentsApi(core),
    coins: createCoinsApi(core),
    admin: createAdminApi(core),
    adminAnalytics: createAdminAnalyticsApi(core),
    chatHistory: createChatHistoryApi(core),
    quests: createQuestsApi(core),
    questsAdmin: createQuestsAdminApi(core),
    referrals: createReferralsApi(core),
  };
}

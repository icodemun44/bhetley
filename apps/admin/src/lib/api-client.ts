import { createApiClient } from "@nepchat/client";

export const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export const apiClient = createApiClient({ baseUrl: API_BASE_URL });

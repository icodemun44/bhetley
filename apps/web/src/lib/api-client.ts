import { createApiClient } from "@nepchat/client";
import { envOrDefault } from "@nepchat/utils";

export const API_BASE_URL = envOrDefault(process.env.NEXT_PUBLIC_API_URL, "http://localhost:4000");

export const apiClient = createApiClient({ baseUrl: API_BASE_URL });

import {
  ESEWA_SANDBOX_PRODUCT_CODE,
  ESEWA_SANDBOX_SECRET_KEY,
  EsewaMode,
  env,
} from "../../shared/config/env.js";

export interface EsewaEndpoints {
  formUrl: string;
  statusUrl: string;
}

const SANDBOX_ENDPOINTS: EsewaEndpoints = {
  formUrl: "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
  statusUrl: "https://rc.esewa.com.np/api/epay/transaction/status/",
};

const PRODUCTION_ENDPOINTS: EsewaEndpoints = {
  formUrl: "https://epay.esewa.com.np/api/epay/main/v2/form",
  statusUrl: "https://epay.esewa.com.np/api/epay/transaction/status/",
};

export function isSandboxMode(): boolean {
  return env.ESEWA_MODE === EsewaMode.Sandbox;
}

export function getEsewaProductCode(): string {
  if (isSandboxMode()) return ESEWA_SANDBOX_PRODUCT_CODE;
  return env.ESEWA_PRODUCT_CODE as string;
}

export function getEsewaSecretKey(): string {
  if (isSandboxMode()) return ESEWA_SANDBOX_SECRET_KEY;
  return env.ESEWA_SECRET_KEY as string;
}

export function getEsewaEndpoints(): EsewaEndpoints {
  return isSandboxMode() ? SANDBOX_ENDPOINTS : PRODUCTION_ENDPOINTS;
}

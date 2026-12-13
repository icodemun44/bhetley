import type { Response } from "express";
import type { ApiErrorBody, ApiResponse } from "@nepchat/types";

export function sendData<TData>(res: Response, data: TData, status = 200): void {
  const body: ApiResponse<TData> = { data, error: null };
  res.status(status).json(body);
}

export function sendError(res: Response, error: ApiErrorBody, status: number): void {
  const body: ApiResponse<never> = { data: null, error };
  res.status(status).json(body);
}

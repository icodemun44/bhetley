import { z } from "zod";

export const webrtcOfferSchema = z.object({
  sessionId: z.string().min(1),
  sdp: z.string().min(1),
});

export const webrtcAnswerSchema = z.object({
  sessionId: z.string().min(1),
  sdp: z.string().min(1),
});

export const webrtcIceCandidateSchema = z.object({
  sessionId: z.string().min(1),
  candidate: z.string().min(1),
  sdpMid: z.string().nullable(),
  sdpMLineIndex: z.number().int().nullable(),
});

export const webrtcFailedSchema = z.object({
  sessionId: z.string().min(1),
});

export const webrtcConnectedSchema = z.object({
  sessionId: z.string().min(1),
});

export type WebrtcOfferInput = z.infer<typeof webrtcOfferSchema>;
export type WebrtcAnswerInput = z.infer<typeof webrtcAnswerSchema>;
export type WebrtcIceCandidateInput = z.infer<typeof webrtcIceCandidateSchema>;
export type WebrtcFailedInput = z.infer<typeof webrtcFailedSchema>;
export type WebrtcConnectedInput = z.infer<typeof webrtcConnectedSchema>;

import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const ADMIN_INVITE_SEND_WINDOW_MS = 60 * 60 * 1000;
const ADMIN_INVITE_SEND_MAX_PER_WINDOW = 20;
const ADMIN_INVITE_ACCEPT_WINDOW_MS = 60 * 1000;
const ADMIN_INVITE_ACCEPT_MAX_PER_WINDOW = 10;

export const adminInviteSendLimiter = new FixedWindowLimiter(
  ADMIN_INVITE_SEND_MAX_PER_WINDOW,
  ADMIN_INVITE_SEND_WINDOW_MS,
);

export const adminInviteAcceptLimiter = new FixedWindowLimiter(
  ADMIN_INVITE_ACCEPT_MAX_PER_WINDOW,
  ADMIN_INVITE_ACCEPT_WINDOW_MS,
);

const ADMIN_MUTATION_WINDOW_MS = 60_000;
const ADMIN_MUTATION_MAX_PER_WINDOW = 60;

export const adminMutationLimiter = new FixedWindowLimiter(
  ADMIN_MUTATION_MAX_PER_WINDOW,
  ADMIN_MUTATION_WINDOW_MS,
);

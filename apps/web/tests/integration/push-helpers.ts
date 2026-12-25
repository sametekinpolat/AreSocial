import { PUSH_SETTLE_MS, sendPendingPushes, type ExpoSender, type PushRunOptions } from "@/lib/services/push";

/**
 * A push run a little later than now, so what a test just made is old enough
 * to push (#391). Sends through `send` only, without waits or Redis.
 */
export const pushRun = (send: ExpoSender, options: PushRunOptions = {}) =>
  sendPendingPushes({
    now: new Date(Date.now() + PUSH_SETTLE_MS + 1_000),
    send,
    saveReceipts: async () => {},
    paceMs: 0,
    retryMs: 0,
    ...options,
  });

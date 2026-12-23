import { actionRateLimits, checkRateLimit, type ActionLimit } from "@/lib/rate-limit";
import { fail, type ServiceFail } from "@/lib/services/result";

/**
 * Per-user limits on posting, commenting, voting and the like (#200).
 *
 * Both transports apply them before calling the service: web server actions
 * through `limitAction`, and `/api/v1` routes through withApi's `limit`
 * option. Same limiter and key either way, so a user shares one budget
 * across the website and the app. A refusal is the usual `RATE_LIMITED`
 * failure, which both clients already show.
 */

const MESSAGES: Record<ActionLimit, string> = {
  post: "You're posting too fast. Please wait a few minutes and try again.",
  postEdit: "You're editing too fast. Please wait a few minutes and try again.",
  comment: "You're commenting too fast. Please wait a few minutes and try again.",
  vote: "You're voting too fast. Please slow down.",
  save: "You're saving too fast. Please slow down.",
  community: "You can create at most 3 communities a day.",
  invite: "You've sent too many invites. Please try again in an hour.",
  membership: "Too many joins and leaves. Please wait a few minutes and try again.",
  event: "You're creating events too fast. Please try again later.",
  rsvp: "Too many RSVP changes. Please wait a few minutes and try again.",
  block: "Too many block changes. Please wait a few minutes and try again.",
  message: "You're sending messages too fast. Please wait a minute and try again.",
  session: "Too many sign-outs. Please wait a few minutes and try again.",
};

/** Spends one `kind` action for `userId`; a failure to return when the limit is used up. */
export async function limitAction(kind: ActionLimit, userId: string): Promise<ServiceFail | null> {
  const { success } = await checkRateLimit(actionRateLimits[kind], `user:${userId}`);
  return success ? null : fail("RATE_LIMITED", MESSAGES[kind]);
}

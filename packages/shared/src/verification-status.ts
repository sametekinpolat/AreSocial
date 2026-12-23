/**
 * How a waiting "check your email" page asks whether the email has been
 * verified (#306), the same on the web and in the app: often at first, then
 * less often, and only while the page is visible. After `stopAfterMs` it
 * stops polling; coming back to the page still checks once.
 */
export const VERIFICATION_POLL = {
  firstDelayMs: 3_000,
  maxDelayMs: 15_000,
  /** Each wait is this much longer than the last, up to `maxDelayMs`. */
  backoff: 1.5,
  stopAfterMs: 15 * 60_000,
} as const;

/** The wait before check number `attempt` (0 = the first check after the page opens). */
export function verificationPollDelay(attempt: number): number {
  const { firstDelayMs, maxDelayMs, backoff } = VERIFICATION_POLL;
  return Math.min(maxDelayMs, Math.round(firstDelayMs * backoff ** Math.max(0, attempt)));
}

/** Whether polling should go on, `elapsedMs` after it started. */
export function verificationPollActive(elapsedMs: number): boolean {
  return elapsedMs < VERIFICATION_POLL.stopAfterMs;
}

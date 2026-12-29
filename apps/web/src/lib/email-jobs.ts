import { sessionOrigin, type SessionKind } from "@aresocial/shared/sessions";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { DelayedError, UnrecoverableError, type Job } from "bullmq";
import type { Prisma } from "@/generated/prisma/client";
import { dailyLimitReached, nearDailyLimit, nextEmailDay } from "@/lib/email-counter";
import {
  sendAccountDeletedEmail,
  sendAccountDeletionCancelledEmail,
  sendAccountDeletionRequestedEmail,
  sendDataExportReadyEmail,
  sendEmailChangedEmail,
  sendEmailChangeRequestedEmail,
  sendMoreSignInsEmail,
  sendNewSignInEmail,
  sendPasswordResetEmail,
  sendSignInMethodEmail,
  sendTwoFactorChangeEmail,
  sendTwoFactorLockedEmail,
  sendTwoFactorResetDoneEmail,
  sendTwoFactorResetRequestedEmail,
  sendVerificationEmail,
  type SignInTwoFactorNote,
  type TwoFactorChange,
} from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { resetIdentifier, sendPendingLink, type ChangeKind } from "@/lib/services/account-tokens";
import { issueNotMeToken, notMeColumns, NOT_ME_TTL_DAYS, type CurrentSession } from "@/lib/services/sessions";
import { EmailNotSentError } from "@/lib/smtp";
import { hashEmailToken, newEmailToken, VERIFICATION_TTL_MS } from "@/lib/tokens";
import { browserLabel } from "@/lib/user-agent";

/**
 * The emails nobody waits for (#452): the worker sends them, tries again
 * when the mail server is away, and lets some wait near the daily limit.
 * `sendEmailLater` (email-queue.ts) adds them.
 *
 * A job never holds a link, token or code. Those are made here, just before
 * sending, so Redis holds no working link and a late one isn't half expired.
 */

type AddressChange = { kind: ChangeKind; newEmail: string };

/** What each job needs to know. Dates are ISO strings: jobs are stored as JSON. */
type EmailData = {
  "password-reset": { userId: string };
  "sign-up-link": object;
  "two-factor-change": { userId: string; change: TwoFactorChange; acting: CurrentSession };
  "two-factor-locked": object;
  "two-factor-reset-requested": { userId: string; takesEffectAt: string };
  "two-factor-reset-done": object;
  "sign-in-method": { change: "added" | "removed"; method: string };
  "email-change-requested": AddressChange & { userId: string; acting: CurrentSession };
  "email-changed": AddressChange & { contactMoved: boolean };
  "deletion-requested": { scheduledAt: string };
  "deletion-cancelled": object;
  "account-deleted": { hadUniversityAddress: boolean };
  "data-export-ready": { expiresAt: string };
  /** `more`: the account had many sign-ins, so this one stands for the rest of them. */
  "sign-in-alert": { kind: SessionKind; sessionId: string; twoFactor?: SignInTwoFactorNote; more?: boolean };
};

type Common = {
  /** The address when it happened. A late notice must not go to one the account got since. */
  to: string;
  /** When it happened. */
  at: string;
  /** Held back until then, because of the daily limit. */
  heldUntil?: number;
};

export type EmailJobName = keyof EmailData;
export type EmailJobInput<N extends EmailJobName> = EmailData[N] & { to: string };
export type EmailJobData<N extends EmailJobName = EmailJobName> = EmailData[N] & Common;

const HOUR = 60 * 60_000;

/** Which go first when several wait (1 is first), and after how long one is no longer worth sending. */
const GROUPS = {
  link: { priority: 1, dropAfterMs: 24 * HOUR },
  notice: { priority: 2, dropAfterMs: 7 * 24 * HOUR },
  alert: { priority: 3, dropAfterMs: 7 * 24 * HOUR },
} as const;

/** Links someone asked for, then notices about the account, then sign-in alerts. */
export function emailGroup(name: EmailJobName) {
  if (name === "password-reset" || name === "sign-up-link") return GROUPS.link;
  return name === "sign-in-alert" ? GROUPS.alert : GROUPS.notice;
}

const SENDERS: { [N in EmailJobName]: (job: EmailJobData<N>) => Promise<unknown> } = {
  "password-reset": async ({ to, userId }) => {
    // Not to an address the account no longer uses (#394).
    if (!(await prisma.user.count({ where: { id: userId, email: to } }))) return;
    await sendPendingLink({
      identifier: resetIdentifier(userId),
      pending: { identifier: resetIdentifier(userId) },
      ttlMs: AUTH_LIMITS.passwordResetTtlMinutes * 60_000,
      send: (token) => sendPasswordResetEmail(to, token, AUTH_LIMITS.passwordResetTtlMinutes),
    });
  },
  "sign-up-link": async ({ to }) => {
    const user = await prisma.user.findFirst({ where: { email: to, emailVerified: null }, select: { username: true } });
    if (!user) return;
    await sendPendingLink({
      identifier: to,
      pending: { identifier: to },
      ttlMs: VERIFICATION_TTL_MS,
      send: (token) => sendVerificationEmail(to, token, user.username, VERIFICATION_TTL_MS / 60_000),
    });
  },
  "two-factor-change": async ({ to, at, userId, change, acting }) =>
    sendTwoFactorChangeEmail(to, change, await issueNotMeToken(acting?.kind, acting?.id, userId, new Date(at))),
  "two-factor-locked": ({ to }) => sendTwoFactorLockedEmail(to),
  "two-factor-reset-requested": async ({ to, userId, takesEffectAt }) => {
    const token = newEmailToken();
    const { count } = await prisma.user.updateMany({
      where: { id: userId, twoFactorResetAt: new Date(takesEffectAt) },
      data: { twoFactorResetCancelHash: hashEmailToken(token) },
    });
    // Cancelled or done since.
    if (count) await sendTwoFactorResetRequestedEmail(to, new Date(takesEffectAt), token);
  },
  "two-factor-reset-done": ({ to }) => sendTwoFactorResetDoneEmail(to),
  "sign-in-method": ({ to, change, method }) => sendSignInMethodEmail(to, { change, method }),
  "email-change-requested": async ({ to, at, userId, kind, newEmail, acting }) =>
    sendEmailChangeRequestedEmail(to, { kind, newEmail }, await issueNotMeToken(acting?.kind, acting?.id, userId, new Date(at))),
  "email-changed": ({ to, kind, newEmail, contactMoved }) => sendEmailChangedEmail(to, { kind, newEmail, contactMoved }),
  "deletion-requested": ({ to, scheduledAt }) => sendAccountDeletionRequestedEmail(to, new Date(scheduledAt)),
  "deletion-cancelled": ({ to }) => sendAccountDeletionCancelledEmail(to),
  "account-deleted": ({ to, hadUniversityAddress }) => sendAccountDeletedEmail(to, hadUniversityAddress),
  "data-export-ready": ({ to, expiresAt }) => sendDataExportReadyEmail(to, new Date(expiresAt)),
  "sign-in-alert": sendAlert,
};

const PLATFORM = { IOS: "iOS", ANDROID: "Android" } as const;

/**
 * Tells the account about a sign-in, also when that session has ended since:
 * signing out quickly must not hide it. Not once the password was changed or
 * "This wasn't me" was used, since a new link could undo that (#396).
 */
async function sendAlert({ to, at, kind, sessionId, twoFactor, more }: EmailJobData<"sign-in-alert">) {
  const where = {
    id: sessionId,
    user: { deletedAt: null },
    OR: [{ revokedReason: null }, { revokedReason: { notIn: ["PASSWORD_CHANGED", "NOT_ME"] } }],
  } satisfies Prisma.WebSessionWhereInput & Prisma.MobileSessionWhereInput;
  const place = { createdAt: true, lastIp: true, city: true, country: true, network: true } as const;
  const session =
    kind === "web"
      ? await prisma.webSession.findFirst({ where, select: { ...place, userAgent: true } })
      : await prisma.mobileSession.findFirst({ where, select: { ...place, deviceName: true, platform: true } });
  if (!session) return;

  const token = newEmailToken();
  // From the sign-in on, not from now: "This wasn't me" uses it to see
  // whether the account got another address after this one was written to.
  const update = { where: { id: sessionId }, data: notMeColumns(token, new Date(at)) };
  await (kind === "web" ? prisma.webSession.updateMany(update) : prisma.mobileSession.updateMany(update));

  if (more) return sendMoreSignInsEmail(to, { notMeToken: token, notMeDays: NOT_ME_TTL_DAYS });
  await sendNewSignInEmail(to, {
    label: "userAgent" in session ? browserLabel(session.userAgent) : `${session.deviceName} (${PLATFORM[session.platform]})`,
    kind,
    at: session.createdAt,
    origin: sessionOrigin({ ...session, ip: session.lastIp }),
    notMeToken: token,
    notMeDays: NOT_ME_TTL_DAYS,
    twoFactor,
  });
}

/** Sends one email now, unless it is no longer wanted. Throws when that fails. */
export async function sendQueuedEmail<N extends EmailJobName>(name: N, data: EmailJobData<N>): Promise<void> {
  await SENDERS[name](data);
}

/**
 * The worker's side: sends the job's email, or puts it off. An error means
 * BullMQ tries again, UnrecoverableError that it won't.
 */
export async function processEmailJob(job: Job, token: string | undefined, now = new Date()): Promise<{ status: "done" | "dropped" }> {
  const name = job.name as EmailJobName;
  if (!Object.hasOwn(SENDERS, name)) throw new UnrecoverableError(`Unknown email job: ${job.name}`);
  const data = job.data as EmailJobData;
  const group = emailGroup(name);
  if (now.getTime() - Date.parse(data.at) > group.dropAfterMs) {
    console.warn(`email job ${name}:${job.id} dropped: too old to send`);
    return { status: "dropped" };
  }
  // Part of the day's emails stays free for links and codes.
  if (group === GROUPS.alert && (await nearDailyLimit(now))) return hold(job, token, now);

  try {
    await sendQueuedEmail(name, data);
    return { status: "done" };
  } catch (error) {
    if (!(error instanceof EmailNotSentError)) throw error;
    // Over the limit, more attempts today would only be refused as well.
    if (error.refused && (await dailyLimitReached(now))) return hold(job, token, now);
    if (error.refusedForGood) throw new UnrecoverableError(error.message);
    throw error;
  }
}

/** Puts the job off until the limit starts again, without using up an attempt. */
async function hold(job: Job, token: string | undefined, now: Date): Promise<never> {
  const heldUntil = nextEmailDay(now);
  await job.updateData({ ...job.data, heldUntil });
  await job.moveToDelayed(heldUntil, token);
  throw new DelayedError();
}

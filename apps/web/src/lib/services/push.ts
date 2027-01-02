import type { PushSettingsResponse } from "@aresocial/shared/api";
import { PushTokenSchema, type PushNotificationType } from "@aresocial/shared/validations/settings";
import { prisma } from "@/lib/prisma";
import { Prisma, type NotificationType } from "@/generated/prisma/client";
import { enqueuePushReceipts, type PushReceiptsJob } from "@/lib/media/queue";
import { reportError } from "@/lib/report-error";
import { NOTIFICATION_TEXT } from "@/lib/services/notification-text";
import { visiblePostSql } from "@/lib/queries/post-card";
import { visibleNotificationSql } from "@/lib/services/notifications";
import { guard, invalid, ok, type ServiceResult } from "@/lib/services/result";

/**
 * Push notifications (#273). Phones register an Expo push token for their
 * mobile session; the media worker's "push-send" job runs every few
 * seconds and pushes what each phone hasn't been told about yet
 * (`PushToken.lastPushedAt`). A burst of notifications between two runs
 * becomes one push ("3 new notifications"). Runs have their own queue, which
 * lets only one work at a time (#391).
 *
 * Push text goes through Expo, Google and Apple, so it never carries names,
 * titles, community names or comment text: only what kind of thing
 * happened, and a link made of ids (`/posts/{id}`, `/messages/{id}`) or `/notifications`.
 * An urgent report always says so, also in a burst (#464).
 */

/* ── This phone's token (API) ────────────────────────────────────────────── */

export async function getPushSettings(sessionId: string): Promise<PushSettingsResponse> {
  const row = await prisma.pushToken.findUnique({ where: { mobileSessionId: sessionId }, select: { mutedTypes: true } });
  return { registered: !!row, mutedTypes: (row?.mutedTypes ?? []) as PushNotificationType[] };
}

/**
 * Saves the token for this session, replacing an older one. A token held
 * by another session (the phone signed in again) moves here, so one phone
 * never gets the same push twice.
 */
export async function registerPushToken(
  sessionId: string,
  input: { token: unknown; mutedTypes: unknown }
): Promise<ServiceResult<PushSettingsResponse>> {
  const parsed = PushTokenSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Couldn't turn on notifications.");
  const { token, mutedTypes } = parsed.data;

  return guard("registerPushToken", "Couldn't turn on notifications. Please try again.", () =>
    prisma.$transaction(async (tx) => {
      await tx.pushToken.deleteMany({ where: { token, mobileSessionId: { not: sessionId } } });
      const row = await tx.pushToken.upsert({
        where: { mobileSessionId: sessionId },
        create: { mobileSessionId: sessionId, token, mutedTypes: mutedTypes ?? [] },
        // A new token doesn't push the backlog: lastPushedAt stays.
        update: { token, ...(mutedTypes && { mutedTypes }) },
        select: { mutedTypes: true },
      });
      return ok("Notifications are on.", { registered: true, mutedTypes: row.mutedTypes as PushNotificationType[] });
    })
  );
}

export async function unregisterPushToken(sessionId: string): Promise<void> {
  await prisma.pushToken.deleteMany({ where: { mobileSessionId: sessionId } });
}

/* ── Sending (worker) ────────────────────────────────────────────────────── */

/**
 * Which service sends pushes: PUSH_NOTIFICATIONS=expo, or none (the
 * default). With none the worker never schedules "push-send", so nothing
 * leaves the server; phones can still register, and get pushes once it's on.
 */
export function pushProvider(): "expo" | null {
  return process.env.PUSH_NOTIFICATIONS?.trim().toLowerCase() === "expo" ? "expo" : null;
}

/** Notifications older than this when first seen aren't pushed: after an outage, the app's list is enough. */
export const PUSH_MAX_AGE_MS = 60 * 60 * 1000;
/**
 * A run leaves newer notifications to the next one (#391). They get their
 * time when they are written, but are seen only once their transaction
 * commits: without this, one that commits during a run would be skipped for
 * good. So it must be longer than the slowest transaction that creates a
 * notification; Prisma ends them after 5 seconds.
 */
export const PUSH_SETTLE_MS = 5_000;
/** Phones loaded, sent and marked together. */
export const PUSH_CHUNK = 1_000;
/** Expo accepts up to 100 messages a request, */
const EXPO_BATCH = 100;
/** and 600 a second: three requests at a time, each taking at least this long. */
const PARALLEL_REQUESTS = 3;
const REQUEST_PACE_MS = 600;
/** Wait before sending a batch again when nobody knows if it arrived. */
const RETRY_MS = 3_000;
const REQUEST_TIMEOUT_MS = 30_000;

export type ExpoMessage = {
  to: string;
  title: string;
  body: string;
  /**
   * `url` is a path the app opens like a link (#272): `/posts/{id}`, `/messages/{id}` or `/notifications`.
   * `/notifications?open={id}` opens the list and then what that notification is about, like a tap on its row
   * (#464): a community's queue can't be linked here, because its address has the community's name. Apps from
   * before it open only the list.
   * `notificationId` comes with a post: tapping the push marks that notification read (#457). A
   * conversation does that itself once it's open, and the list when a row in it is tapped.
   */
  data: { url: string; notificationId?: string };
  badge: number;
  sound: "default";
  priority: "high";
  channelId: "default";
  /** The latest notification's id: a repeated push replaces the first copy (iOS; `tag` on Android). */
  collapseId: string;
  tag: string;
};
type ExpoError = { status: "error"; message?: string; details?: { error?: string } };
export type ExpoTicket = { status: "ok"; id: string } | ExpoError;
export type ExpoSender = (messages: ExpoMessage[]) => Promise<ExpoTicket[]>;
export type ExpoReceipts = Record<string, { status: "ok" } | ExpoError>;

/**
 * Why a request gave no tickets:
 * - `unsent`: Expo took nothing and won't take more now (no connection, 429, 5xx).
 * - `refused`: Expo refused this request; others may work.
 * - `unclear`: it may have been accepted (timeout, lost connection, unreadable answer).
 */
export class ExpoRequestError extends Error {
  constructor(
    readonly kind: "unsent" | "refused" | "unclear",
    message: string
  ) {
    super(message);
  }
}

const SEND_URL = "https://exp.host/--/api/v2/push/send";
const NOT_CONNECTED = /^(ECONNREFUSED|ENOTFOUND|EAI_AGAIN|EHOSTUNREACH|ENETUNREACH|UND_ERR_CONNECT_TIMEOUT|ERR_TLS|CERT_|UNABLE_TO_|SELF_SIGNED|DEPTH_ZERO)/;

/** Posts to Expo's push service. EXPO_ACCESS_TOKEN is needed only when the Expo project requires it. */
async function postToExpo(url: string | URL, body: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        ...(process.env.EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const { code, syscall } = ((error as Error).cause ?? {}) as { code?: string; syscall?: string };
    const kind = syscall === "connect" || NOT_CONNECTED.test(code ?? "") ? "unsent" : "unclear";
    throw new ExpoRequestError(kind, code ?? (error as Error).message);
  }
  const json = (await response.json().catch(() => null)) as { data?: unknown; errors?: { code?: string }[] } | null;
  // Only the code: Expo's details can list push tokens.
  const code = json?.errors?.[0]?.code;
  const reason = `HTTP ${response.status}${code ? ` ${code}` : ""}`;
  // A gateway that gave up waiting: the request may still have gone through.
  if (response.status === 504) throw new ExpoRequestError("unclear", reason);
  if (response.status === 429 || response.status >= 500 || code === "TOO_MANY_REQUESTS") throw new ExpoRequestError("unsent", reason);
  if (!response.ok || code) throw new ExpoRequestError("refused", reason);
  return json?.data;
}

const sendUrl = () => process.env.EXPO_PUSH_URL || SEND_URL;

export const sendToExpo: ExpoSender = async (messages) => {
  const data = await postToExpo(sendUrl(), messages);
  if (!Array.isArray(data) || data.length !== messages.length) throw new ExpoRequestError("unclear", "unexpected reply");
  return data as ExpoTicket[];
};

/** What Google and Apple answered, by ticket id. Up to 1,000 ids. */
export async function receiptsFromExpo(ids: string[]): Promise<ExpoReceipts> {
  const data = await postToExpo(new URL("getReceipts", sendUrl()), { ids });
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new ExpoRequestError("unclear", "unexpected reply");
  return data as ExpoReceipts;
}

type DuePhone = {
  id: string;
  token: string;
  /** Every unread notification, muted types too. */
  badge: number;
  /** New ones to push; 0 when all are muted, hidden or about a post that's gone (#472). */
  fresh: number;
  /** The newest of those, an urgent report first (#464). Null when there are none. */
  notificationId: string | null;
  type: NotificationType | null;
  postId: string | null;
  commentId: string | null;
  conversationId: string | null;
};

/**
 * The next phones, by id, with something new to push: an active session
 * (not ended, not outdated by a password change, account not being deleted)
 * and an unread notification newer than the last push. One query, however
 * many phones there are.
 */
async function duePhones(cutoff: Date, after: string): Promise<DuePhone[]> {
  const since = new Date(cutoff.getTime() - PUSH_MAX_AGE_MS);
  return prisma.$queryRaw<DuePhone[]>`
    WITH phones AS (
      SELECT t.id, t.token, t."mutedTypes", GREATEST(t."lastPushedAt", ${since}) AS since, s."userId"
      FROM "PushToken" t
      JOIN "MobileSession" s ON s.id = t."mobileSessionId"
      JOIN "User" u ON u.id = s."userId"
      WHERE t.id > ${after}::uuid
        AND s."revokedAt" IS NULL
        AND s."sessionVersion" = u."sessionVersion"
        AND u."deletionScheduledAt" IS NULL
        AND u."deletedAt" IS NULL
        AND EXISTS (
          SELECT 1 FROM "Notification" n
          WHERE n."userId" = s."userId" AND NOT n."isRead"
            AND n."createdAt" > GREATEST(t."lastPushedAt", ${since})
            AND n."createdAt" <= ${cutoff}
        )
      ORDER BY t.id
      LIMIT ${PUSH_CHUNK}
    )
    SELECT p.id, p.token, c.badge, c.fresh, l.id AS "notificationId", l.type::text AS type, l."postId", l."commentId", l."conversationId"
    FROM phones p
    CROSS JOIN LATERAL (
      SELECT count(*)::int AS badge,
        (count(*) FILTER (WHERE f.fresh))::int AS fresh,
        (array_agg(n.id ORDER BY (n.type = 'URGENT_REPORT') DESC, n."createdAt" DESC, n.id) FILTER (WHERE f.fresh))[1] AS latest
      FROM "Notification" n
      CROSS JOIN LATERAL (
        SELECT n."createdAt" > p.since AND n."createdAt" <= ${cutoff} AND n.type <> ALL (p."mutedTypes")
          AND (n."postId" IS NULL OR n.type = 'MODERATION' OR ${visiblePostSql(Prisma.sql`n."postId"`)}) AS fresh
      ) f
      WHERE n."userId" = p."userId" AND NOT n."isRead" AND ${visibleNotificationSql}
    ) c
    LEFT JOIN "Notification" l ON l.id = c.latest
    ORDER BY p.id`;
}

/** The push for one phone, or null when everything new is muted, hidden (blocks, deleted communities) or about a post that's gone. */
function messageFor(phone: DuePhone): ExpoMessage | null {
  if (!phone.notificationId || !phone.type) return null;
  const base = {
    to: phone.token,
    badge: phone.badge,
    sound: "default",
    priority: "high",
    channelId: "default",
    collapseId: phone.notificationId,
    tag: phone.notificationId,
  } as const;
  if (phone.fresh > 1 && phone.type !== "URGENT_REPORT") return { ...base, title: "AreSocial", body: `${phone.fresh} new notifications`, data: { url: "/notifications" } };
  // Ids only: a post's web link has its title in the slug. A message's
  // push never says who sent it or what it says (#59).
  // A removed post has no page: its notice opens the list (#537).
  const data =
    phone.postId && phone.type !== "MODERATION"
      ? { url: `/posts/${phone.postId}${phone.commentId ? `?comment=${phone.commentId}` : ""}`, notificationId: phone.notificationId }
      : phone.type === "REPORTS" || phone.type === "URGENT_REPORT"
        ? { url: `/notifications?open=${phone.notificationId}` }
        : { url: phone.conversationId ? `/messages/${phone.conversationId}` : "/notifications" };
  return { ...base, ...NOTIFICATION_TEXT[phone.type], data };
}

/**
 * Notes that these phones know everything up to the cutoff; never moves back.
 * Raw, so `updatedAt` stays the time the phone last registered (`deleteTokens`).
 */
async function markPushed(ids: string[], cutoff: Date): Promise<void> {
  if (!ids.length) return;
  await prisma.$executeRaw`
    UPDATE "PushToken" SET "lastPushedAt" = ${cutoff} WHERE id = ANY (${ids}::uuid[]) AND "lastPushedAt" < ${cutoff}`;
}

/** Deletes tokens that no longer work, unless the phone has registered again since they were used. */
async function deleteTokens(ids: string[], usedAt: Date): Promise<number> {
  if (!ids.length) return 0;
  return (await prisma.pushToken.deleteMany({ where: { id: { in: ids }, updatedAt: { lte: usedAt } } })).count;
}

/** Errors that sending again won't fix. */
const LASTING_ERRORS = new Set(["DeviceNotRegistered", "MessageTooBig", "MismatchSenderId", "InvalidCredentials"]);
const CREDENTIAL_ERRORS = new Set(["MismatchSenderId", "InvalidCredentials"]);

function logRefusals(source: string, errors: ExpoError[]): void {
  const counts = new Map<string, number>();
  for (const e of errors) {
    // Not `message`: it can contain the push token.
    const code = e.details?.error ?? "unknown error";
    if (code !== "DeviceNotRegistered") counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  for (const [code, count] of counts) {
    const text = `[push] ${source} refused ${count} pushes: ${code}`;
    if (CREDENTIAL_ERRORS.has(code)) {
      console.error(`ERROR: ${text}. Check the push credentials in the Expo project.`);
      reportError("push credentials", new Error(code), { log: false });
    } else console.warn(text);
  }
}

/** Waits, or less when the worker stops. */
const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done);
  });

export type PushRun = { sent: number; removed: number; failed: number };
export type PushRunOptions = {
  now?: Date;
  send?: ExpoSender;
  saveReceipts?: (job: PushReceiptsJob) => Promise<void>;
  /** Ends the run after the requests being sent; the next run does the rest. */
  signal?: AbortSignal;
  paceMs?: number;
  retryMs?: number;
};

/**
 * One run of the "push-send" job, a chunk of phones at a time. Each phone is
 * pushed at most once a run. What happens when Expo doesn't take a push:
 * - not sent or refused for now: the phone keeps its `lastPushedAt`, so the
 *   next run tries again, until the notification is PUSH_MAX_AGE_MS old;
 * - unclear whether it was sent: once more now, and then never again, so a
 *   slow Expo doesn't make a phone buzz every run;
 * - `DeviceNotRegistered`: the token is deleted.
 * When Expo is down or unclear, the run ends and the next one goes on.
 */
export async function sendPendingPushes({
  now = new Date(),
  send = sendToExpo,
  saveReceipts = enqueuePushReceipts,
  signal,
  paceMs = REQUEST_PACE_MS,
  retryMs = RETRY_MS,
}: PushRunOptions = {}): Promise<PushRun> {
  const run: PushRun = { sent: 0, removed: 0, failed: 0 };
  // A run queued before pushes were turned off sends nothing.
  if (pushProvider() !== "expo") return run;
  const started = Date.now();
  const cutoff = new Date(now.getTime() - PUSH_SETTLE_MS);
  let phones = 0;
  let stopped = false;

  type Ready = { id: string; message: ExpoMessage };

  async function deliver(batch: Ready[], loadedAt: Date, receipts: PushReceiptsJob["sent"]): Promise<void> {
    const messages = batch.map((b) => b.message);
    const ids = batch.map((b) => b.id);
    let unclear = false;
    let refusedRequest = false;
    let tickets: ExpoTicket[] | null = null;
    let lastError: unknown;
    for (let attempt = 1; !tickets && attempt <= 2; attempt++) {
      if (attempt === 2) await pause(retryMs, signal);
      try {
        tickets = await send(messages);
      } catch (error) {
        lastError = error;
        const kind = error instanceof ExpoRequestError ? error.kind : "unclear";
        console.error(`[push] ${batch.length} pushes ${kind}: ${error instanceof Error ? error.message : error}`);
        if (kind === "unclear") unclear = true;
        else if (!unclear) {
          refusedRequest = kind === "refused";
          break;
        }
      }
    }
    if (!tickets) {
      reportError("sending pushes", lastError, { log: false });
      run.failed += batch.length;
      if (!refusedRequest) stopped = true;
      if (unclear) await markPushed(ids, cutoff);
      return;
    }

    const refused: ExpoError[] = [];
    const gone: string[] = [];
    const done: string[] = [];
    for (const [i, ticket] of tickets.entries()) {
      if (ticket.status === "ok") {
        run.sent++;
        receipts.push([ticket.id, ids[i]]);
        done.push(ids[i]);
        continue;
      }
      const code = ticket.details?.error ?? "";
      refused.push(ticket);
      if (code === "DeviceNotRegistered") gone.push(ids[i]);
      else run.failed++;
      // After an unclear first try the phone may already have it.
      if (unclear || LASTING_ERRORS.has(code)) done.push(ids[i]);
    }
    await markPushed(done, cutoff);
    run.removed += await deleteTokens(gone, loadedAt);
    logRefusals("Expo", refused);
  }

  const ended = () => stopped || !!signal?.aborted;
  for (let after = "00000000-0000-0000-0000-000000000000"; !ended(); ) {
    const loadedAt = new Date();
    const chunk = await duePhones(cutoff, after);
    if (!chunk.length) break;
    phones += chunk.length;
    after = chunk[chunk.length - 1].id;

    const ready: Ready[] = [];
    const quiet: string[] = [];
    for (const phone of chunk) {
      const message = messageFor(phone);
      if (message) ready.push({ id: phone.id, message });
      else quiet.push(phone.id);
    }
    // Muted or hidden: nothing to push, but don't look at them again.
    await markPushed(quiet, cutoff);

    const receipts: PushReceiptsJob["sent"] = [];
    const lane = async () => {
      try {
        while (ready.length && !ended()) {
          await Promise.all([deliver(ready.splice(0, EXPO_BATCH), loadedAt, receipts), pause(paceMs, signal)]);
        }
      } catch (error) {
        // A phone can't be marked: send no more.
        stopped = true;
        throw error;
      }
    };
    // Every lane finishes before an error ends the run, so nothing is sent while the next run works.
    const lanes = await Promise.allSettled(Array.from({ length: PARALLEL_REQUESTS }, lane));
    if (receipts.length) {
      await saveReceipts({ sentAt: loadedAt.toISOString(), sent: receipts }).catch((error) => {
        console.error(`[push] The receipts of ${receipts.length} pushes won't be checked: ${error instanceof Error ? error.message : error}`);
        reportError("saving push receipts", error, { log: false });
      });
    }
    for (const result of lanes) if (result.status === "rejected") throw result.reason;
    if (chunk.length < PUSH_CHUNK) break;
  }
  if (phones) {
    console.log(
      `[push] ${phones} phones in ${Date.now() - started} ms: ${run.sent} sent, ${run.failed} failed, ${run.removed} removed${ended() ? "; ended early" : ""}`
    );
  }
  return run;
}

/**
 * The "push-receipts" job, 15 minutes after a push: a ticket only says that
 * Expo took it, the receipt what Google or Apple answered. Deletes tokens
 * that no longer work and logs the rest; never sends anything again.
 */
export async function checkPushReceipts(
  { sentAt, sent }: PushReceiptsJob,
  fetchReceipts: (ids: string[]) => Promise<ExpoReceipts> = receiptsFromExpo
): Promise<{ delivered: number; failed: number; missing: number; removed: number }> {
  const result = { delivered: 0, failed: 0, missing: 0, removed: 0 };
  if (pushProvider() !== "expo") return result;
  const receipts = await fetchReceipts(sent.map(([ticketId]) => ticketId));
  const refused: ExpoError[] = [];
  const gone: string[] = [];
  for (const [ticketId, tokenId] of sent) {
    const receipt = receipts[ticketId];
    if (!receipt) result.missing++;
    else if (receipt.status === "ok") result.delivered++;
    else {
      result.failed++;
      refused.push(receipt);
      if (receipt.details?.error === "DeviceNotRegistered") gone.push(tokenId);
    }
  }
  result.removed = await deleteTokens(gone, new Date(sentAt));
  logRefusals("Google or Apple", refused);
  if (result.missing) console.warn(`[push] Expo has no receipt for ${result.missing} pushes`);
  return result;
}

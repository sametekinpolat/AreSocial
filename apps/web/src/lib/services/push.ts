import type { PushSettingsResponse } from "@aresocial/shared/api";
import { PushTokenSchema, type PushNotificationType } from "@aresocial/shared/validations/settings";
import { prisma } from "@/lib/prisma";
import { NotificationType } from "@/generated/prisma/client";
import { countUnreadNotifications, visibleNotificationWhere } from "@/lib/services/notifications";
import { guard, invalid, ok, type ServiceResult } from "@/lib/services/result";

/**
 * Push notifications (#273). Phones register an Expo push token for their
 * mobile session; the media worker's "push-send" job runs every few
 * seconds and pushes what each phone hasn't been told about yet
 * (`PushToken.lastPushedAt`). A burst of notifications between two runs
 * becomes one push ("3 new notifications").
 *
 * Push text goes through Expo, Google and Apple, so it never carries names,
 * titles, community names or comment text: only what kind of thing
 * happened, and a link made of ids (`/posts/{id}`, `/messages/{id}`) or `/notifications`.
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
/** Expo accepts up to 100 messages a request. */
const EXPO_BATCH = 100;

const PUSH_TEXT: Record<NotificationType, { title: string; body: string }> = {
  REPLY: { title: "New reply", body: "Someone replied to you." },
  MENTION: { title: "New mention", body: "Someone mentioned you." },
  DIRECT_MESSAGE: { title: "New message", body: "You have a new message." },
  COMMUNITY_INVITE: { title: "Community invite", body: "You're invited to join a community." },
  COMMUNITY_EVENT: { title: "New event", body: "There's a new event in one of your communities." },
  REPORTS: { title: "Reports waiting", body: "Reports are waiting for your review." },
  URGENT_REPORT: { title: "Urgent report", body: "An urgent report needs your review." },
  BADGE_REVOKED: { title: "Badge removed", body: "A moderator removed one of your badges." },
  MALWARE_BLOCKED: { title: "Upload blocked", body: "The antivirus blocked an upload." },
  COMMUNITY_DELETED: { title: "Community deleted", body: "A community you moderate was deleted." },
};

export type ExpoMessage = {
  to: string;
  title: string;
  body: string;
  /** `url` is a path the app opens like a link (#272): `/posts/{id}`, `/messages/{id}` or `/notifications`. */
  data: { url: string };
  badge: number;
  sound: "default";
  priority: "high";
  channelId: "default";
};
export type ExpoTicket = { status: "ok"; id: string } | { status: "error"; message?: string; details?: { error?: string } };
export type ExpoSender = (messages: ExpoMessage[]) => Promise<ExpoTicket[]>;

/** Posts to Expo's push service. EXPO_ACCESS_TOKEN is needed only when the Expo project requires it. */
export const sendToExpo: ExpoSender = async (messages) => {
  const response = await fetch(process.env.EXPO_PUSH_URL || "https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      ...(process.env.EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
    },
    body: JSON.stringify(messages),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Expo push failed with HTTP ${response.status}`);
  const json = (await response.json()) as { data?: ExpoTicket[] };
  if (!Array.isArray(json.data) || json.data.length !== messages.length) throw new Error("Expo push gave an unexpected reply");
  return json.data;
};

type Due = { id: string; token: string; mutedTypes: NotificationType[]; lastPushedAt: Date; userId: string };

/**
 * Tokens with something new to push: an active session (not ended, not
 * outdated by a password change, account not being deleted) and an unread
 * notification newer than the last push.
 */
async function dueTokens(now: Date): Promise<Due[]> {
  const since = new Date(now.getTime() - PUSH_MAX_AGE_MS);
  return prisma.$queryRaw<Due[]>`
    SELECT t.id, t.token, t."mutedTypes"::text[] AS "mutedTypes", t."lastPushedAt", s."userId"
    FROM "PushToken" t
    JOIN "MobileSession" s ON s.id = t."mobileSessionId"
    JOIN "User" u ON u.id = s."userId"
    WHERE s."revokedAt" IS NULL
      AND s."sessionVersion" = u."sessionVersion"
      AND u."deletionScheduledAt" IS NULL
      AND u."deletedAt" IS NULL
      AND EXISTS (
        SELECT 1 FROM "Notification" n
        WHERE n."userId" = s."userId" AND NOT n."isRead"
          AND n."createdAt" > GREATEST(t."lastPushedAt", ${since})
          AND n."createdAt" <= ${now}
      )`;
}

/** The push for one phone, or null when everything new is muted or hidden (blocks). */
async function messageFor(due: Due, now: Date, badge: number): Promise<ExpoMessage | null> {
  const since = new Date(Math.max(due.lastPushedAt.getTime(), now.getTime() - PUSH_MAX_AGE_MS));
  const where = {
    ...visibleNotificationWhere(due.userId),
    isRead: false,
    createdAt: { gt: since, lte: now },
    ...(due.mutedTypes.length ? { type: { notIn: due.mutedTypes } } : {}),
  };
  const [count, latest] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findFirst({
      where,
      orderBy: { createdAt: "desc" },
      select: { type: true, postId: true, conversationId: true },
    }),
  ]);
  if (!latest) return null;
  const base = { to: due.token, badge, sound: "default", priority: "high", channelId: "default" } as const;
  if (count > 1) return { ...base, title: "AreSocial", body: `${count} new notifications`, data: { url: "/notifications" } };
  // Ids only: a post's web link has its title in the slug. A message's
  // push never says who sent it or what it says (#59).
  const url = latest.postId
    ? `/posts/${latest.postId}`
    : latest.conversationId
      ? `/messages/${latest.conversationId}`
      : "/notifications";
  return { ...base, ...PUSH_TEXT[latest.type], data: { url } };
}

export type PushRun = { sent: number; removed: number; failed: number };

/**
 * One run of the "push-send" job. Each phone is pushed at most once a run;
 * tokens Expo calls `DeviceNotRegistered` are deleted. When a request to
 * Expo fails, those phones keep their `lastPushedAt` and the next run tries again.
 */
export async function sendPendingPushes(now = new Date(), send: ExpoSender = sendToExpo): Promise<PushRun> {
  const run: PushRun = { sent: 0, removed: 0, failed: 0 };
  // A run queued before pushes were turned off sends nothing.
  if (pushProvider() !== "expo") return run;
  const due = await dueTokens(now);
  if (!due.length) return run;

  const badges = new Map<string, number>();
  const ready: { tokenId: string; message: ExpoMessage }[] = [];
  const quiet: string[] = [];
  for (const d of due) {
    if (!badges.has(d.userId)) badges.set(d.userId, await countUnreadNotifications(d.userId));
    const message = await messageFor(d, now, badges.get(d.userId)!);
    if (message) ready.push({ tokenId: d.id, message });
    else quiet.push(d.id);
  }
  // Muted or hidden: nothing to push, but don't look at them again.
  if (quiet.length) await prisma.pushToken.updateMany({ where: { id: { in: quiet } }, data: { lastPushedAt: now } });

  for (let i = 0; i < ready.length; i += EXPO_BATCH) {
    const batch = ready.slice(i, i + EXPO_BATCH);
    let tickets: ExpoTicket[];
    try {
      tickets = await send(batch.map((b) => b.message));
    } catch (error) {
      console.error(`[push] ${batch.length} pushes not sent: ${error instanceof Error ? error.message : error}`);
      run.failed += batch.length;
      continue;
    }
    const gone = batch.filter((_, j) => {
      const t = tickets[j];
      return t?.status === "error" && t.details?.error === "DeviceNotRegistered";
    });
    for (const [j, t] of tickets.entries()) {
      if (t.status === "error" && t.details?.error !== "DeviceNotRegistered") {
        console.warn(`[push] Expo refused a push: ${t.details?.error ?? t.message ?? "unknown error"}`);
      }
      if (t.status === "ok" && batch[j]) run.sent++;
    }
    if (gone.length) {
      const { count } = await prisma.pushToken.deleteMany({ where: { id: { in: gone.map((b) => b.tokenId) } } });
      run.removed += count;
    }
    await prisma.pushToken.updateMany({ where: { id: { in: batch.map((b) => b.tokenId) } }, data: { lastPushedAt: now } });
  }
  return run;
}

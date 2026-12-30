import type {
  ConversationResponse,
  ConversationSummary,
  DirectMessage,
  InboxResponse,
  MessageEligibility,
  MessagePerson,
  MessagingSettingsResponse,
  ReportedMessageContext,
} from "@aresocial/shared/api";
import {
  MESSAGE_LIMITS,
  MessageBodySchema,
  WhoCanMessageSchema,
  type WhoCanMessage,
} from "@aresocial/shared/validations/messages";
import { ClientKeySchema } from "@aresocial/shared/client-key";
import { BadgeCategory, NotificationType, Prisma, ReportStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import { decodeCursor, encodeCursor } from "@/lib/pagination";
import { authorStateSelect, contentKeptSql, type AuthorStateFields } from "@/lib/queries/account-visibility";
import { staffBadgeOf, staffBadgeSelect } from "@/lib/queries/badges";
import { evidenceRetentionDays } from "@/lib/media/config";
import { publishEvent, signalUnread } from "@/lib/realtime/bus";
import { isBlockedBetween } from "@/lib/services/blocks";
import { recordOrigin } from "@/lib/services/content-origin";
import { recordEvidenceAccess } from "@/lib/services/evidence";
import { activeHolds } from "@/lib/services/legal-records";
import { isGlobalModerator } from "@/lib/services/moderation";
import { createOnce, keyInUse } from "@/lib/services/client-key";
import { fail, guard, invalid, isUniqueViolation, ok, type ServiceResult } from "@/lib/services/result";
import { realCommunity } from "@/lib/queries/community-visibility";

/**
 * Direct messages (#59): one-to-one conversations.
 *
 * Who can write to whom:
 * - Nobody, either way, when either blocked the other (#89). The blocker
 *   doesn't see the conversation in their inbox; it comes back on unblock.
 * - Starting a conversation follows the recipient's "Who can message me"
 *   setting. Once a conversation exists, either person can always reply:
 *   the setting only decides who can start one.
 * - Not to or from an account that is being deleted (#144).
 *
 * Limits against spam: at most `unansweredMax` messages until the other
 * person replies, `newConversationsPerDay` new conversations a day (fewer
 * for new accounts), and the per-minute `message` action limit, which the
 * transports apply (#200).
 *
 * Messages are private: only the two people read them. Global moderators
 * see a reported message with the messages around it, and every such view
 * is logged as evidence access. Deleting or removing a message hides its
 * text from both people; the text is kept as evidence and erased after the
 * evidence retention period.
 */

export const DELETED_PERSON = "Deleted account";
const DAY_MS = 24 * 60 * 60 * 1000;

const NOT_FOUND = () => fail("NOT_FOUND", "Conversation not found.");

/** Both ids, sorted: a pair has one conversation. */
export function pairKey(a: string, b: string): string {
  return [a, b].sort().join(":");
}

/* ── Shapes ──────────────────────────────────────────────────────────────── */

export const personSelect = {
  id: true,
  username: true,
  name: true,
  image: true,
  deletedAt: true,
  ...authorStateSelect,
  ...staffBadgeSelect,
} satisfies Prisma.UserSelect;
type PersonRow = Prisma.UserGetPayload<{ select: typeof personSelect }>;

const isGone = (u: { deletedAt: Date | null; deletionScheduledAt: Date | null }) =>
  u.deletedAt !== null || u.deletionScheduledAt !== null;

export function toPerson(u: PersonRow): MessagePerson {
  if (isGone(u)) {
    return { id: u.id, username: null, handle: DELETED_PERSON, name: null, image: null, badge: null, deleted: true };
  }
  return {
    id: u.id,
    username: u.username,
    handle: displayName(u, "user"),
    name: u.name,
    image: u.image,
    badge: staffBadgeOf(u),
    deleted: false,
  };
}

export const messageSelect = {
  id: true,
  conversationId: true,
  senderId: true,
  body: true,
  createdAt: true,
  deletedAt: true,
  removedAt: true,
  clientKey: true,
  sender: { select: authorStateSelect },
} satisfies Prisma.MessageSelect;
type MessageRow = Prisma.MessageGetPayload<{ select: typeof messageSelect }>;

/** Removed with the sender's content ("Also remove my posts and comments", #144). */
const removedWithAccount = (sender: AuthorStateFields) => sender.deletionScheduledAt !== null && sender.deletionRemovesContent;

/**
 * A message its sender deleted stays "deleted" when a moderator removes it
 * later: in a conversation of two, a new label would say who reported it (#461).
 * Only `viewerId`'s own messages carry their key (#369).
 */
export function toMessage(m: MessageRow, viewerId: string | null): DirectMessage {
  const state = m.deletedAt ? "deleted" : m.removedAt ? "removed" : removedWithAccount(m.sender) ? "deleted" : "visible";
  return {
    id: m.id,
    conversationId: m.conversationId,
    senderId: m.senderId,
    body: state === "visible" ? m.body : null,
    createdAt: m.createdAt.toISOString(),
    state,
    ...(m.clientKey && m.senderId === viewerId ? { clientKey: m.clientKey } : {}),
  };
}

/* ── Who can message whom ────────────────────────────────────────────────── */

const REFUSAL: Record<Exclude<WhoCanMessage, "EVERYONE">, (handle: string) => string> = {
  COMMUNITIES: (h) => `${h} only accepts messages from people in their communities.`,
  STAFF_AND_MODERATORS: (h) => `${h} only accepts messages from university staff and moderators.`,
  MESSAGED_ONLY: (h) => `${h} only accepts messages from people they've messaged.`,
};

type Eligibility = MessageEligibility & { code: "NOT_FOUND" | "FORBIDDEN" | "INVALID" | null };

const refuse = (code: Eligibility["code"], reason: string, conversationId: string | null = null): Eligibility => ({
  allowed: false,
  reason,
  conversationId,
  code,
});

/** Shares a community with them; profile communities don't count. */
async function sharesCommunity(a: string, b: string) {
  const n = await prisma.community.count({
    where: { ...realCommunity, AND: [{ members: { some: { userId: a } } }, { members: { some: { userId: b } } }] },
  });
  return n > 0;
}

/**
 * Verified university staff (a University staff badge, self-verified or
 * granted), a global moderator, or the owner or a moderator of a community
 * the recipient is in. Roles as they are now.
 */
async function isStaffOrModeratorFor(senderId: string, recipientId: string) {
  const [staff, globalMod, communityMod] = await Promise.all([
    prisma.userBadge.count({ where: { userId: senderId, badge: { category: BadgeCategory.UNIVERSITY_STAFF } } }),
    prisma.globalModerator.count({ where: { userId: senderId } }),
    prisma.community.count({
      where: {
        ...realCommunity,
        members: { some: { userId: recipientId } },
        OR: [{ ownerId: senderId }, { moderators: { some: { userId: senderId } } }],
      },
    }),
  ]);
  return staff + globalMod + communityMod > 0;
}

async function eligibility(senderId: string, recipientId: string): Promise<Eligibility> {
  if (senderId === recipientId) return refuse("INVALID", "You can't message yourself.");
  const [recipient, conversation] = await Promise.all([
    prisma.user.findUnique({
      where: { id: recipientId },
      select: {
        id: true,
        username: true,
        name: true,
        deletedAt: true,
        deletionScheduledAt: true,
        preferences: { select: { whoCanMessage: true } },
      },
    }),
    prisma.conversation.findUnique({ where: { pairKey: pairKey(senderId, recipientId) }, select: { id: true } }),
  ]);
  const conversationId = conversation?.id ?? null;
  if (!recipient) return refuse("NOT_FOUND", "That user doesn't exist.");
  if (isGone(recipient)) return refuse("FORBIDDEN", "This account is being deleted.", conversationId);
  // Who blocked whom isn't said: the blocked person isn't told (#89).
  if (await isBlockedBetween(senderId, recipientId)) return refuse("FORBIDDEN", "You can't message this person.", conversationId);

  // An existing conversation always carries on.
  if (conversationId) return { allowed: true, reason: null, conversationId, code: null };

  const setting = recipient.preferences?.whoCanMessage ?? "EVERYONE";
  if (setting === "EVERYONE") return { allowed: true, reason: null, conversationId, code: null };
  const allowed =
    setting === "COMMUNITIES"
      ? await sharesCommunity(senderId, recipientId)
      : setting === "STAFF_AND_MODERATORS"
        ? await isStaffOrModeratorFor(senderId, recipientId)
        : false;
  if (allowed) return { allowed: true, reason: null, conversationId, code: null };
  return refuse("FORBIDDEN", REFUSAL[setting](displayName(recipient, "user")));
}

/** Whether `senderId` can message `recipientId`, and why not: for the Message button. */
export async function canMessage(senderId: string, recipientId: string): Promise<MessageEligibility> {
  const { allowed, reason, conversationId } = await eligibility(senderId, recipientId);
  return { allowed, reason, conversationId };
}

/* ── Sending ─────────────────────────────────────────────────────────────── */

/** The spam limits that don't fit a plain rate limiter. A refusal, or null. */
async function spamLimit(senderId: string, conversationId: string | null, now: Date) {
  if (conversationId) {
    // Oldest first: a reply is normally among the first few messages, so the
    // conversation's date index finds it at once. Unsorted, Postgres may scan the
    // whole table. "Not the sender" is the other person: naming them could make
    // Postgres read their older messages in other conversations first (#481).
    const reply = await prisma.message.findFirst({
      where: { conversationId, senderId: { not: senderId } },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    if (reply) return null;
    const sent = await prisma.message.count({ where: { conversationId, senderId }, take: MESSAGE_LIMITS.unansweredMax });
    if (sent >= MESSAGE_LIMITS.unansweredMax) {
      return fail("RATE_LIMITED", "Wait for a reply before sending more messages.");
    }
    return null;
  }
  const sender = await prisma.user.findUniqueOrThrow({ where: { id: senderId }, select: { createdAt: true } });
  const isNew = now.getTime() - sender.createdAt.getTime() < MESSAGE_LIMITS.newAccountDays * DAY_MS;
  const max = isNew ? MESSAGE_LIMITS.newConversationsPerDayNewAccount : MESSAGE_LIMITS.newConversationsPerDay;
  const started = await prisma.conversation.count({
    where: { startedById: senderId, createdAt: { gt: new Date(now.getTime() - DAY_MS) } },
  });
  if (started >= max) {
    return fail("RATE_LIMITED", `You can start at most ${max} new conversations a day. Try again tomorrow.`);
  }
  return null;
}

/** The conversation for this pair, created with its two participants when it's the first message. */
async function conversationFor(tx: Prisma.TransactionClient, senderId: string, recipientId: string, now: Date) {
  const key = pairKey(senderId, recipientId);
  const existing = await tx.conversation.findUnique({ where: { pairKey: key }, select: { id: true } });
  if (existing) return existing.id;
  const created = await tx.conversation.create({
    data: {
      pairKey: key,
      startedById: senderId,
      createdAt: now,
      lastMessageAt: now,
      participants: { create: [{ userId: senderId }, { userId: recipientId }] },
    },
    select: { id: true },
  });
  return created.id;
}

/**
 * One DIRECT_MESSAGE notification per conversation: created by the first
 * message, raised again by the first one after it was read, and left alone
 * while it's still unread, so a burst of messages notifies (and pushes) once.
 */
async function raiseNotification(
  tx: Prisma.TransactionClient,
  recipientId: string,
  senderId: string,
  conversationId: string
) {
  // Its own time, not the message's: pushes only look a few seconds back (PUSH_SETTLE_MS, #391).
  const createdAt = new Date();
  const latest = await tx.notification.findFirst({
    where: { userId: recipientId, type: NotificationType.DIRECT_MESSAGE, conversationId },
    orderBy: { createdAt: "desc" },
    select: { id: true, isRead: true },
  });
  if (!latest) {
    await tx.notification.create({
      data: { userId: recipientId, actorId: senderId, type: NotificationType.DIRECT_MESSAGE, conversationId, createdAt },
    });
  } else if (latest.isRead) {
    await tx.notification.update({ where: { id: latest.id }, data: { isRead: false, actorId: senderId, createdAt } });
  }
}

/**
 * Sends a message to someone, starting the conversation if there is none.
 * With a `clientKey` (one per message), sending it again answers with the
 * message it stored before (#369).
 */
export async function sendMessage(
  senderId: string,
  recipientId: string,
  rawBody: unknown,
  rawKey?: unknown
): Promise<ServiceResult<{ message: DirectMessage }>> {
  const parsed = MessageBodySchema.safeParse(rawBody);
  if (!parsed.success) return invalid(parsed.error, "Write a message.");
  const key = ClientKeySchema.safeParse(rawKey);
  if (!key.success) return invalid(key.error, "Couldn't send the message.");
  return createOnce(
    key.data,
    (clientKey) => findSavedMessage(senderId, recipientId, parsed.data, clientKey),
    () => storeMessage(senderId, recipientId, parsed.data, key.data)
  );
}

/** The message an earlier try with this key stored (#369). Nobody is told about it again. */
async function findSavedMessage(senderId: string, recipientId: string, body: string, clientKey: string) {
  const saved = await prisma.message.findUnique({
    where: { senderId_clientKey: { senderId, clientKey } },
    select: { ...messageSelect, conversation: { select: { pairKey: true } } },
  });
  if (!saved) return null;
  // An erased message has no text left to compare.
  if (saved.conversation.pairKey !== pairKey(senderId, recipientId) || (saved.body !== null && saved.body !== body)) return keyInUse();
  return ok("Sent.", { message: toMessage(saved, senderId) });
}

async function storeMessage(
  senderId: string,
  recipientId: string,
  body: string,
  clientKey: string | undefined
): Promise<ServiceResult<{ message: DirectMessage }>> {

  const check = await eligibility(senderId, recipientId);
  if (!check.allowed) return fail(check.code ?? "FORBIDDEN", check.reason ?? "You can't message this person.");
  const now = new Date();
  const limited = await spamLimit(senderId, check.conversationId, now);
  if (limited) return limited;

  return guard("sendMessage", "Couldn't send the message. Please try again.", async () => {
    const write = () =>
      prisma.$transaction(async (tx) => {
        const conversationId = await conversationFor(tx, senderId, recipientId, now);
        const message = await tx.message.create({
          data: { conversationId, senderId, body, clientKey, createdAt: now },
          select: messageSelect,
        });
        await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } });
        await recordOrigin(tx, "MESSAGE_SEND", message.id, senderId);
        await raiseNotification(tx, recipientId, senderId, conversationId);
        return message;
      });
    let row: MessageRow;
    try {
      row = await write();
    } catch (error) {
      // Both people sent a first message at once: the other one created the conversation.
      if (!isUniqueViolation(error)) throw error;
      row = await write();
    }
    const message = toMessage(row, senderId);
    await Promise.all([
      publishEvent([senderId], { type: "message", message }),
      publishEvent([recipientId], { type: "message", message: toMessage(row, recipientId) }),
    ]);
    await signalUnread([recipientId]);
    return ok("Sent.", { message });
  });
}

/** A reply inside a conversation the sender is part of. */
export async function replyInConversation(
  senderId: string,
  conversationId: string,
  rawBody: unknown,
  clientKey?: unknown
): Promise<ServiceResult<{ message: DirectMessage }>> {
  const other = await otherParticipant(senderId, conversationId);
  if (!other) return NOT_FOUND();
  return sendMessage(senderId, other, rawBody, clientKey);
}

/** The other person in a one-to-one conversation, or null when `userId` isn't in it. */
async function otherParticipant(userId: string, conversationId: string): Promise<string | null> {
  const rows = await prisma.conversationParticipant.findMany({ where: { conversationId }, select: { userId: true } });
  if (!rows.some((r) => r.userId === userId)) return null;
  return rows.find((r) => r.userId !== userId)?.userId ?? null;
}

/* ── Reading ─────────────────────────────────────────────────────────────── */

const INBOX = "inbox";
const MESSAGES = "messages";

/** Unread messages from others in each of the user's conversations given. */
async function unreadByConversation(userId: string, conversationIds: string[]): Promise<Map<string, number>> {
  if (!conversationIds.length) return new Map();
  const rows = await prisma.$queryRaw<{ conversationId: string; unread: number }[]>`
    SELECT p."conversationId", COUNT(m.id)::int AS unread
    FROM "ConversationParticipant" p
    JOIN "Message" m ON m."conversationId" = p."conversationId"
    WHERE p."userId" = ${userId}::uuid
      AND p."conversationId" = ANY(${conversationIds}::uuid[])
      AND m."senderId" <> p."userId"
      AND m."deletedAt" IS NULL AND m."removedAt" IS NULL
      AND m."createdAt" > COALESCE(p."lastReadAt", '-infinity'::timestamp)
      AND ${contentKeptSql(Prisma.sql`m."senderId"`)}
    GROUP BY p."conversationId"`;
  return new Map(rows.map((r) => [r.conversationId, r.unread]));
}

/**
 * Conversations with unread messages, for the Messages badge. Conversations
 * with someone the user blocked don't count: they're hidden from the inbox.
 */
export async function countUnreadConversations(userId: string): Promise<number> {
  const [row] = await prisma.$queryRaw<{ n: number }[]>`
    SELECT COUNT(DISTINCT p."conversationId")::int AS n
    FROM "ConversationParticipant" p
    JOIN "Message" m ON m."conversationId" = p."conversationId"
    WHERE p."userId" = ${userId}::uuid
      AND m."senderId" <> p."userId"
      AND m."deletedAt" IS NULL AND m."removedAt" IS NULL
      AND m."createdAt" > COALESCE(p."lastReadAt", '-infinity'::timestamp)
      AND NOT EXISTS (SELECT 1 FROM "UserBlock" b WHERE b."blockerId" = p."userId" AND b."blockedId" = m."senderId")
      AND ${contentKeptSql(Prisma.sql`m."senderId"`)}`;
  return row?.n ?? 0;
}

/** The inbox: the user's conversations, newest first, minus those with someone they blocked. */
export async function listConversations(userId: string, rawCursor?: string | null): Promise<ServiceResult<InboxResponse>> {
  const cursor = decodeCursor(rawCursor, INBOX, "date");
  if (cursor === "invalid") return fail("INVALID", "That page link is not valid.");
  const blocked = await prisma.userBlock.findMany({ where: { blockerId: userId }, select: { blockedId: true } });

  const rows = await prisma.conversationParticipant.findMany({
    where: {
      userId,
      conversation: {
        participants: { none: { userId: { in: blocked.map((b) => b.blockedId) } } },
        ...(cursor
          ? { OR: [{ lastMessageAt: { lt: cursor.value } }, { lastMessageAt: cursor.value, id: { lt: cursor.id } }] }
          : {}),
      },
    },
    orderBy: [{ conversation: { lastMessageAt: "desc" } }, { conversationId: "desc" }],
    take: MESSAGE_LIMITS.inboxPageSize + 1,
    select: {
      conversation: {
        select: {
          id: true,
          lastMessageAt: true,
          participants: { where: { userId: { not: userId } }, select: { user: { select: personSelect } } },
          messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1, select: messageSelect },
        },
      },
    },
  });
  const page = rows.slice(0, MESSAGE_LIMITS.inboxPageSize);
  const unread = await unreadByConversation(userId, page.map((r) => r.conversation.id));
  const conversations: ConversationSummary[] = page.flatMap(({ conversation: c }) => {
    const other = c.participants[0]?.user;
    if (!other) return [];
    return [
      {
        id: c.id,
        other: toPerson(other),
        lastMessage: c.messages[0] ? toMessage(c.messages[0], userId) : null,
        lastMessageAt: c.lastMessageAt.toISOString(),
        unread: unread.get(c.id) ?? 0,
      },
    ];
  });
  const last = page.at(-1)?.conversation;
  const nextCursor =
    rows.length > MESSAGE_LIMITS.inboxPageSize && last
      ? encodeCursor({ scope: INBOX, value: last.lastMessageAt.toISOString(), id: last.id })
      : null;
  return ok("", { conversations, nextCursor });
}

/** A page of a conversation, oldest first; the cursor goes further back. Participants only. */
export async function getConversation(
  userId: string,
  conversationId: string,
  rawCursor?: string | null
): Promise<ServiceResult<ConversationResponse>> {
  const cursor = decodeCursor(rawCursor, MESSAGES, "date");
  if (cursor === "invalid") return fail("INVALID", "That page link is not valid.");
  const otherId = await otherParticipant(userId, conversationId);
  if (!otherId) return NOT_FOUND();

  const [other, rows, canSend] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: otherId }, select: personSelect }),
    prisma.message.findMany({
      where: {
        conversationId,
        ...(cursor
          ? { OR: [{ createdAt: { lt: cursor.value } }, { createdAt: cursor.value, id: { lt: cursor.id } }] }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: MESSAGE_LIMITS.pageSize + 1,
      select: messageSelect,
    }),
    canMessage(userId, otherId),
  ]);
  const page = rows.slice(0, MESSAGE_LIMITS.pageSize);
  const oldest = page.at(-1);
  return ok("", {
    id: conversationId,
    other: toPerson(other),
    messages: page.reverse().map((m) => toMessage(m, userId)),
    nextCursor:
      rows.length > MESSAGE_LIMITS.pageSize && oldest
        ? encodeCursor({ scope: MESSAGES, value: oldest.createdAt.toISOString(), id: oldest.id })
        : null,
    canSend,
  });
}

/**
 * Marks the conversation read, with its notification. With `upTo`, only up
 * to that message: the newest one the reader has loaded with nothing missing
 * before it (#377). Anything newer stays unread, and so does the
 * notification. The mark never moves back, so a tab that is behind can't
 * undo one that is ahead. Without `upTo` (older app builds) everything is read.
 */
export async function markConversationRead(userId: string, conversationId: string, upTo?: string): Promise<ServiceResult> {
  if (!(await otherParticipant(userId, conversationId))) return NOT_FOUND();
  let readAt = new Date();
  if (upTo) {
    const message = await prisma.message.findFirst({ where: { id: upTo, conversationId }, select: { createdAt: true } });
    if (!message) return fail("INVALID", "That message isn't in this conversation.");
    readAt = message.createdAt;
  }
  await prisma.conversationParticipant.updateMany({
    where: { conversationId, userId, OR: [{ lastReadAt: null }, { lastReadAt: { lt: readAt } }] },
    data: { lastReadAt: readAt },
  });
  if (upTo && (await unreadByConversation(userId, [conversationId])).size > 0) {
    // No `read` event: other tabs would show the whole conversation as read.
    await signalUnread([userId]);
    return ok("");
  }
  await prisma.notification.updateMany({
    where: { userId, conversationId, type: NotificationType.DIRECT_MESSAGE, isRead: false },
    data: { isRead: true },
  });
  // Other tabs and the phone clear their badges too.
  await publishEvent([userId], { type: "read", conversationId });
  await signalUnread([userId]);
  return ok("");
}

/* ── Deleting ────────────────────────────────────────────────────────────── */

/**
 * Deletes one of your own messages: both people see "Message deleted". The
 * text is kept, hidden, as evidence, and erased after the retention period.
 * Until then the other person can report it (#461).
 */
export async function deleteMessage(userId: string, messageId: string): Promise<ServiceResult> {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { senderId: true, conversationId: true, deletedAt: true, removedAt: true },
  });
  if (!message) return fail("NOT_FOUND", "Message not found.");
  if (message.senderId !== userId) {
    const inConversation = await otherParticipant(userId, message.conversationId);
    return inConversation ? fail("FORBIDDEN", "You can only delete your own messages.") : fail("NOT_FOUND", "Message not found.");
  }
  if (message.deletedAt || message.removedAt) return ok("Message deleted.");

  await prisma.message.update({ where: { id: messageId }, data: { deletedAt: new Date() } });
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId: message.conversationId },
    select: { userId: true },
  });
  const ids = participants.map((p) => p.userId);
  await publishEvent(ids, { type: "message-deleted", conversationId: message.conversationId, messageId, state: "deleted" });
  await signalUnread(ids.filter((id) => id !== userId));
  return ok("Message deleted.");
}

/* ── Settings ────────────────────────────────────────────────────────────── */

export async function getMessagingSettings(userId: string): Promise<MessagingSettingsResponse> {
  const row = await prisma.userPreference.findUnique({ where: { userId }, select: { whoCanMessage: true } });
  return { whoCanMessage: row?.whoCanMessage ?? "EVERYONE" };
}

export async function setWhoCanMessage(userId: string, input: unknown): Promise<ServiceResult<MessagingSettingsResponse>> {
  const parsed = WhoCanMessageSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Pick who can message you.");
  const { whoCanMessage } = parsed.data;
  return guard("setWhoCanMessage", "Couldn't save the setting. Please try again.", async () => {
    await prisma.userPreference.upsert({
      where: { userId },
      create: { userId, whoCanMessage },
      update: { whoCanMessage },
    });
    return ok("Saved.", { whoCanMessage });
  });
}

/* ── Moderation ──────────────────────────────────────────────────────────── */

const contextSelect = { ...messageSelect, body: true } satisfies Prisma.MessageSelect;

/**
 * A reported message with the `reportContext` messages on each side, for
 * global moderators deciding on the report. Deleted and removed messages
 * keep their text here (`text`). Every view is logged as evidence access;
 * if the log can't be written, nothing is shown.
 */
export async function getReportedMessageContext(
  moderatorId: string,
  reportId: string
): Promise<ServiceResult<ReportedMessageContext>> {
  if (!(await isGlobalModerator(moderatorId))) return fail("FORBIDDEN", "Only global moderators can see this.");
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: {
      reportedUserId: true,
      message: { select: { id: true, conversationId: true, createdAt: true } },
    },
  });
  if (!report?.message) return fail("NOT_FOUND", "Report not found.");
  const { id: messageId, conversationId, createdAt } = report.message;

  const [before, at, after, participants] = await Promise.all([
    prisma.message.findMany({
      where: { conversationId, OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: messageId } }] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: MESSAGE_LIMITS.reportContext,
      select: contextSelect,
    }),
    prisma.message.findUniqueOrThrow({ where: { id: messageId }, select: contextSelect }),
    prisma.message.findMany({
      where: { conversationId, OR: [{ createdAt: { gt: createdAt } }, { createdAt, id: { gt: messageId } }] },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: MESSAGE_LIMITS.reportContext,
      select: contextSelect,
    }),
    prisma.conversationParticipant.findMany({ where: { conversationId }, select: { user: { select: personSelect } } }),
  ]);

  return guard("getReportedMessageContext", "Couldn't open the messages.", async () => {
    await recordEvidenceAccess(prisma, moderatorId, {
      action: "VIEW_MESSAGES",
      targetUserId: report.reportedUserId,
      details: { reportId, messageId, conversationId, shown: before.length + 1 + after.length },
    });
    return ok("", {
      reportId,
      messageId,
      participants: participants.map((p) => toPerson(p.user)),
      messages: [...before.reverse(), at, ...after].map((m) => {
        const message = toMessage(m, null);
        // Moderators see a removal also when the sender had deleted the message first.
        return { ...message, state: m.removedAt ? "removed" : message.state, text: m.body };
      }),
    });
  });
}

/** Hides a reported message from both people (a global moderator's "remove"). Returns whether it changed. */
export async function removeMessage(tx: Prisma.TransactionClient, moderatorId: string, messageId: string): Promise<boolean> {
  const { count } = await tx.message.updateMany({
    where: { id: messageId, removedAt: null },
    data: { removedAt: new Date(), removedById: moderatorId },
  });
  return count > 0;
}

/** Tells both people's open screens that a message was removed, unless its sender had deleted it: nothing changes for them. */
export async function announceRemoval(messageId: string): Promise<void> {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { conversationId: true, deletedAt: true, conversation: { select: { participants: { select: { userId: true } } } } },
  });
  if (!message || message.deletedAt) return;
  const ids = message.conversation.participants.map((p) => p.userId);
  await publishEvent(ids, { type: "message-deleted", conversationId: message.conversationId, messageId, state: "removed" });
  await signalUnread(ids);
}

/* ── Retention ───────────────────────────────────────────────────────────── */

/**
 * Erases the text of messages deleted or removed longer ago than the
 * evidence retention period. Kept: messages of users on legal hold, and
 * messages with a report still waiting for a decision.
 */
export async function eraseExpiredMessages(now = new Date()): Promise<{ erased: number }> {
  const cutoff = new Date(now.getTime() - evidenceRetentionDays() * DAY_MS);
  const { users: held } = await activeHolds();
  const { count } = await prisma.message.updateMany({
    where: {
      body: { not: null },
      OR: [{ deletedAt: { lt: cutoff } }, { removedAt: { lt: cutoff } }],
      senderId: { notIn: held },
      reports: { none: { OR: [{ platformStatus: ReportStatus.PENDING }, { status: ReportStatus.PENDING }] } },
    },
    data: { body: null },
  });
  return { erased: count };
}

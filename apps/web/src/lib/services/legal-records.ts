import type { LegalHoldKind, OriginAction, OriginClient } from "@/generated/prisma/client";
import { parseEvidenceQuery, severalAccountsText } from "@/lib/evidence/query";
import { legalRecordRetentionDays } from "@/lib/legal-retention";
import { prisma } from "@/lib/prisma";
import { accountIds } from "@/lib/services/account-lookup";
import { recordEvidenceAccess } from "@/lib/services/evidence";
import { isGlobalModerator } from "@/lib/services/moderation";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { RecordHoldSchema, RecordLookupSchema } from "@aresocial/shared/validations/evidence";

/**
 * Activity records for legal requests (#267): where posts, comments and
 * other actions came from (ContentOrigin), looked up only by global
 * moderators, only with a stated reason, and every lookup logged in the
 * evidence access log with its reason and what it found. Never part of
 * everyday moderation: community moderators and regular users get "not
 * found", and there is no /api/v1 route.
 */

const NOT_FOUND = () => fail("NOT_FOUND", "Not found.");
/** One lookup shows at most this many rows; narrow it to see more. */
export const RECORD_LOOKUP_LIMIT = 500;

export type ActivityRecord = {
  id: string;
  action: OriginAction;
  targetId: string;
  userId: string;
  /** Live username, or the one kept for a deleted account. */
  username: string | null;
  accountDeleted: boolean;
  client: OriginClient;
  sessionId: string | null;
  ip: string | null;
  port: number | null;
  userAgent: string | null;
  createdAt: Date;
  /** Kept past the retention period by a legal hold on its user or content. */
  held: boolean;
};

/** A browser or app sign-in of the account looked up (#266). */
export type SessionRecord = {
  id: string;
  kind: "web" | "mobile";
  /** Browser user agent, or the app's device name and platform. */
  client: string;
  signedInAt: Date;
  lastUsedAt: Date;
  signInIp: string | null;
  lastIp: string | null;
  place: string | null;
  network: string | null;
  endedAt: Date | null;
  endReason: string | null;
};

export type RecordLookup = {
  records: ActivityRecord[];
  /** Sign-ins of the account, when the search named exactly one (newest first). */
  sessions: SessionRecord[];
  /** The account looked up, when the search named exactly one. */
  userId: string | null;
  /** How many accounts the username or email matched; null for other searches. */
  matchedAccounts: number | null;
  /** When unheld records are deleted: this many days after they were written. */
  retentionDays: number;
  /** More rows matched than are shown. */
  truncated: boolean;
};

/** Active holds, as the sets of user ids and content ids they cover. */
export async function activeHolds() {
  const holds = await prisma.legalHold.findMany({ where: { releasedAt: null }, select: { kind: true, targetId: true } });
  return {
    users: holds.filter((h) => h.kind === "USER").map((h) => h.targetId),
    content: holds.filter((h) => h.kind !== "USER").map((h) => h.targetId),
  };
}

const SESSION_FIELDS = {
  id: true,
  createdAt: true,
  lastUsedAt: true,
  signInIp: true,
  lastIp: true,
  city: true,
  country: true,
  network: true,
  revokedAt: true,
  revokedReason: true,
} as const;

/** All of an account's web and app sign-ins, ended ones included, newest first. */
async function accountSessions(userId: string): Promise<SessionRecord[]> {
  const [web, mobile] = await Promise.all([
    prisma.webSession.findMany({ where: { userId }, select: { ...SESSION_FIELDS, userAgent: true } }),
    prisma.mobileSession.findMany({ where: { userId }, select: { ...SESSION_FIELDS, deviceName: true, platform: true } }),
  ]);
  type Row = (typeof web)[number] | (typeof mobile)[number];
  const row = (s: Row, kind: SessionRecord["kind"], client: string): SessionRecord => ({
    id: s.id,
    kind,
    client,
    signedInAt: s.createdAt,
    lastUsedAt: s.lastUsedAt,
    signInIp: s.signInIp,
    lastIp: s.lastIp,
    place: [s.city, s.country].filter(Boolean).join(", ") || null,
    network: s.network,
    endedAt: s.revokedAt,
    endReason: s.revokedReason,
  });
  return [
    ...web.map((s) => row(s, "web", s.userAgent ?? "Unknown browser")),
    ...mobile.map((s) => row(s, "mobile", `${s.deviceName} (${s.platform.toLowerCase()})`)),
  ].sort((a, b) => b.signedInAt.getTime() - a.signedInAt.getTime());
}

/** Which rows a search means, and which single account it names, if any. */
async function resolve(q: string) {
  const lookup = parseEvidenceQuery(q);
  if (!lookup || lookup.kind === "hash") return null;
  switch (lookup.kind) {
    case "post":
      return { where: { targetId: lookup.postId }, userId: null, postId: lookup.postId, matchedAccounts: null };
    case "id":
      return { where: { OR: [{ targetId: lookup.id }, { userId: lookup.id }] }, userId: null, postId: null, matchedAccounts: null };
    case "email":
    case "username": {
      const ids = await accountIds(lookup.kind, lookup.kind === "email" ? lookup.email : lookup.username);
      return {
        where: { userId: { in: ids } },
        userId: ids.length === 1 ? ids[0] : null,
        postId: null,
        matchedAccounts: ids.length,
      };
    }
  }
}

/** Runs and logs a lookup; `action` says whether it was looked at or exported. */
async function lookUp(
  actorId: string,
  input: unknown,
  action: "RECORD_LOOKUP" | "RECORD_EXPORT"
): Promise<ServiceResult<RecordLookup & { query: string; reason: string }>> {
  if (!(await isGlobalModerator(actorId))) return NOT_FOUND();
  const parsed = RecordLookupSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Give a search and a reason.");
  const { q, reason } = parsed.data;
  const target = await resolve(q);
  if (!target) return fail("INVALID", "Search by username, email, post link or id.");

  return guard("lookUpRecords", "The records could not be loaded.", async () => {
    const rows = await prisma.contentOrigin.findMany({
      where: target.where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: RECORD_LOOKUP_LIMIT + 1,
    });
    const shown = rows.slice(0, RECORD_LOOKUP_LIMIT);
    const userIds = [...new Set(shown.map((r) => r.userId))];
    const [live, deleted, holds, sessions] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, username: true, deletedAt: true } }),
      prisma.deletedAccount.findMany({ where: { id: { in: userIds } }, select: { id: true, username: true } }),
      activeHolds(),
      target.userId ? accountSessions(target.userId) : Promise.resolve([]),
    ]);
    const name = (id: string) => {
      const user = live.find((u) => u.id === id);
      const gone = deleted.find((d) => d.id === id);
      return { username: user?.username ?? gone?.username ?? null, accountDeleted: !user || !!user.deletedAt };
    };

    // Logged before anything is shown: no log, no results.
    await recordEvidenceAccess(prisma, actorId, {
      action,
      targetUserId: target.userId,
      targetPostId: target.postId,
      details: {
        query: q,
        reason,
        found: shown.length,
        recordIds: shown.map((r) => r.id),
        sessionIds: sessions.map((s) => s.id),
      },
    });

    return ok("Records loaded.", {
      query: q,
      reason,
      userId: target.userId,
      matchedAccounts: target.matchedAccounts,
      sessions,
      retentionDays: legalRecordRetentionDays(),
      truncated: rows.length > shown.length,
      records: shown.map((r) => ({
        id: r.id,
        action: r.action,
        targetId: r.targetId,
        userId: r.userId,
        ...name(r.userId),
        client: r.client,
        sessionId: r.webSessionId ?? r.mobileSessionId,
        ip: r.ip,
        port: r.port,
        userAgent: r.userAgent,
        createdAt: r.createdAt,
        held: holds.users.includes(r.userId) || holds.content.includes(r.targetId),
      })),
    });
  });
}

/** Activity records by username, email, post link or id. Reason required; logged. */
export async function lookUpActivityRecords(actorId: string, input: unknown): Promise<ServiceResult<RecordLookup>> {
  return lookUp(actorId, input, "RECORD_LOOKUP");
}

const CSV_COLUMNS = ["time_utc", "action", "target_id", "user_id", "username", "client", "session_id", "ip", "port", "user_agent"];

const csvCell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
  // Quote everything, and neutralise spreadsheet formulas.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** The same lookup as a CSV file, e.g. to hand to the authorities. Logged as an export. */
export async function exportActivityRecords(
  actorId: string,
  input: unknown
): Promise<ServiceResult<{ filename: string; csv: string }>> {
  const result = await lookUp(actorId, input, "RECORD_EXPORT");
  if (!result.ok) return result;
  const { records, query, reason, matchedAccounts } = result.data;
  const lines = [
    `# AreSocial activity records for "${query.replace(/"/g, "'")}", exported ${new Date().toISOString()}. Reason: ${reason.replace(/[\r\n]/g, " ")}`,
    ...(matchedAccounts && matchedAccounts > 1 ? [`# ${severalAccountsText(matchedAccounts)}`] : []),
    CSV_COLUMNS.join(","),
    ...records.map((r) =>
      [r.createdAt, r.action, r.targetId, r.userId, r.username, r.client, r.sessionId, r.ip, r.port, r.userAgent]
        .map(csvCell)
        .join(",")
    ),
    // Sign-ins (#266): the session id is the target; ip is the sign-in address.
    ...result.data.sessions.map((s) =>
      [s.signedInAt, s.kind === "web" ? "WEB_SIGN_IN" : "APP_SIGN_IN", s.id, result.data.userId, records[0]?.username ?? null, s.kind === "web" ? "WEB" : "MOBILE", s.id, s.signInIp, null, s.client]
        .map(csvCell)
        .join(",")
    ),
  ];
  const stamp = new Date().toISOString().slice(0, 10);
  return ok("Records exported.", { filename: `activity-records-${stamp}.csv`, csv: `${lines.join("\r\n")}\r\n` });
}

/* ── Legal hold ──────────────────────────────────────────────────────────── */

export type ActiveLegalHold = { id: string; kind: LegalHoldKind; targetId: string; reason: string; createdAt: Date };

export async function listLegalHolds(actorId: string): Promise<ServiceResult<ActiveLegalHold[]>> {
  if (!(await isGlobalModerator(actorId))) return NOT_FOUND();
  const holds = await prisma.legalHold.findMany({
    where: { releasedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, kind: true, targetId: true, reason: true, createdAt: true },
  });
  return ok("Legal holds loaded.", holds);
}

async function targetExists(kind: LegalHoldKind, id: string): Promise<boolean> {
  switch (kind) {
    case "USER":
      return Boolean(
        (await prisma.user.findUnique({ where: { id }, select: { id: true } })) ??
          (await prisma.deletedAccount.findUnique({ where: { id }, select: { id: true } }))
      );
    case "POST":
      return Boolean(await prisma.post.findUnique({ where: { id }, select: { id: true } }));
    case "COMMENT":
      return Boolean(await prisma.comment.findUnique({ where: { id }, select: { id: true } }));
  }
}

/**
 * Puts a user's, a post's or a comment's activity records on legal hold,
 * or releases it. Held records never expire. Reason required; logged.
 */
export async function setRecordLegalHold(actorId: string, input: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(actorId))) return NOT_FOUND();
  const parsed = RecordHoldSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Give a reason for the legal hold.");
  const { kind, targetId } = parsed.data;
  if (!(await targetExists(kind, targetId))) return fail("NOT_FOUND", "Nothing to hold: that doesn't exist.");

  const targetIds = { targetUserId: kind === "USER" ? targetId : null, targetPostId: kind === "POST" ? targetId : null };
  return guard("setRecordLegalHold", "The legal hold could not be changed.", async () => {
    if (parsed.data.hold) {
      const { reason } = parsed.data;
      const held = await prisma.legalHold.findFirst({ where: { targetId, kind, releasedAt: null }, select: { id: true } });
      if (held) return fail("CONFLICT", "That is already on legal hold.");
      await prisma.$transaction(async (tx) => {
        await tx.legalHold.create({ data: { kind, targetId, reason, setById: actorId } });
        await recordEvidenceAccess(tx, actorId, { action: "LEGAL_HOLD", ...targetIds, details: { kind, targetId, reason } });
      });
      return ok("Put on legal hold. These records won't expire.");
    }
    const released = await prisma.$transaction(async (tx) => {
      const holds = await tx.legalHold.findMany({ where: { targetId, kind, releasedAt: null }, select: { reason: true } });
      if (!holds.length) return false;
      await tx.legalHold.updateMany({
        where: { targetId, kind, releasedAt: null },
        data: { releasedAt: new Date(), releasedById: actorId },
      });
      await recordEvidenceAccess(tx, actorId, {
        action: "LEGAL_HOLD_RELEASE",
        ...targetIds,
        details: { kind, targetId, previousReason: holds[0].reason },
      });
      return true;
    });
    return released ? ok("Legal hold released.") : fail("NOT_FOUND", "That isn't on legal hold.");
  });
}

/* ── Expiry ──────────────────────────────────────────────────────────────── */

/**
 * The worker's daily "legal-records-expire" job: deletes ContentOrigin rows
 * older than the retention period, except those of a held user or about
 * held content, and web and app sessions that ended that long ago, except
 * a held user's.
 */
export async function expireActivityRecords(now = new Date()): Promise<{ deleted: number; sessionsDeleted: number }> {
  const cutoff = new Date(now.getTime() - legalRecordRetentionDays() * 86_400_000);
  const holds = await activeHolds();
  const { count } = await prisma.contentOrigin.deleteMany({
    where: { createdAt: { lt: cutoff }, userId: { notIn: holds.users }, targetId: { notIn: holds.content } },
  });
  // Sign-ins (#266) are kept as long, counted from when they ended: signed
  // out, or last used (an idle session has long expired by then).
  const endedBefore = {
    userId: { notIn: holds.users },
    OR: [{ revokedAt: { lt: cutoff } }, { revokedAt: null, lastUsedAt: { lt: cutoff } }],
  };
  const [web, mobile] = await Promise.all([
    prisma.webSession.deleteMany({ where: endedBefore }),
    prisma.mobileSession.deleteMany({ where: endedBefore }),
  ]);
  return { deleted: count, sessionsDeleted: web.count + mobile.count };
}

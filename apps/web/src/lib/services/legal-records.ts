import { createHash } from "node:crypto";
import type { LegalHoldKind, OriginAction, OriginClient, Prisma } from "@/generated/prisma/client";
import { exactCount, parseEvidenceQuery, recordPeriodText, severalAccountsText } from "@/lib/evidence/query";
import { legalRecordRetentionDays } from "@/lib/legal-retention";
import { prisma } from "@/lib/prisma";
import { accountIds } from "@/lib/services/account-lookup";
import { recordEvidenceAccess } from "@/lib/services/evidence";
import { isGlobalModerator } from "@/lib/services/moderation";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { WEB_SESSION_TOUCH_MS } from "@/lib/services/sessions";
import { eventTimeToDate } from "@aresocial/shared/event-time";
import { EVIDENCE_LIMITS, RecordHoldSchema, RecordLookupSchema } from "@aresocial/shared/validations/evidence";
import { MOBILE_AUTH_LIMITS } from "@aresocial/shared/validations/mobile-auth";

/**
 * Activity records for legal requests (#267): where posts, comments and
 * other actions came from (ContentOrigin), looked up only by global
 * moderators, only with a stated reason, and every lookup logged in the
 * evidence access log with its reason and what it found. Never part of
 * everyday moderation: community moderators and regular users get "not
 * found", and there is no /api/v1 route.
 */

const NOT_FOUND = () => fail("NOT_FOUND", "Not found.");
/** An export reads this many rows at a time. */
const RECORD_BATCH = 1_000;
/** The most a whole lookup or export may take. After that it fails, and no file is made. */
const RECORD_READ_TIMEOUT_MS = 30_000;
const NEWEST_FIRST = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.ContentOriginOrderByWithRelationInput[];

type Db = Prisma.TransactionClient | typeof prisma;

const countLabel = (n: number, one: string) => `${exactCount(n)} ${one}${n === 1 ? "" : "s"}`;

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
  userId: string;
  username: string | null;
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
  /** Sign-ins of the accounts the search named (newest first); none for a post or other item. */
  sessions: SessionRecord[];
  /** The account looked up, when the search named exactly one. */
  userId: string | null;
  /** How many accounts the username or email matched; null for other searches. */
  matchedAccounts: number | null;
  /** When unheld records are deleted: this many days after they were written. */
  retentionDays: number;
  /** How many records match; `records` holds the newest of them. */
  total: number;
};

/** Active holds, as the sets of user ids and content ids they cover. */
export async function activeHolds(db: Db = prisma) {
  const holds = await db.legalHold.findMany({ where: { releasedAt: null }, select: { kind: true, targetId: true } });
  return {
    users: holds.filter((h) => h.kind === "USER").map((h) => h.targetId),
    content: holds.filter((h) => h.kind !== "USER").map((h) => h.targetId),
  };
}

const SESSION_FIELDS = {
  id: true,
  userId: true,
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

type Period = { from?: string; to?: string };
/** A period's first moment, and the first one after it. */
type Bounds = { start?: Date; end?: Date };

/** A period's days are Istanbul days. */
function periodBounds({ from, to }: Period): Bounds {
  const dayStart = (day: string) => eventTimeToDate(day, "00:00") ?? undefined;
  const dayAfter = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return { start: from ? dayStart(from) : undefined, end: to ? dayStart(dayAfter(to)) : undefined };
}

/**
 * The accounts' web and app sign-ins, ended ones included, newest first.
 * With a period, those that started before it ended and were last used, or
 * ended, after it began. `lastUsedAt` runs behind by up to the time between
 * two writes, so that much is allowed for.
 */
async function accountSessions(db: Db, accounts: Account[], { start, end }: Bounds): Promise<SessionRecord[]> {
  const where = (writtenEveryMs: number) => ({
    userId: { in: accounts.map((a) => a.id) },
    createdAt: { lt: end },
    ...(start && {
      OR: [{ revokedAt: { gte: start } }, { revokedAt: null, lastUsedAt: { gte: new Date(start.getTime() - writtenEveryMs) } }],
    }),
  });
  const web = await db.webSession.findMany({
    where: where(WEB_SESSION_TOUCH_MS),
    select: { ...SESSION_FIELDS, userAgent: true },
  });
  const mobile = await db.mobileSession.findMany({
    where: where(MOBILE_AUTH_LIMITS.accessTokenMinutes * 60_000),
    select: { ...SESSION_FIELDS, deviceName: true, platform: true },
  });
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  type Row = (typeof web)[number] | (typeof mobile)[number];
  const row = (s: Row, kind: SessionRecord["kind"], client: string): SessionRecord => ({
    id: s.id,
    userId: s.userId,
    username: usernames.get(s.userId) ?? null,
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

type Account = { id: string; username: string | null; deleted: boolean };

/** Who these ids are or were. Ids of no known account are left out. */
async function accountsById(db: Db, ids: string[]): Promise<Account[]> {
  const live = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true, deletedAt: true } });
  const deleted = await db.deletedAccount.findMany({ where: { id: { in: ids } }, select: { id: true, username: true } });
  const kept = new Map(deleted.map((d) => [d.id, d.username]));
  return [
    ...live.map((u) => ({ id: u.id, username: u.username ?? kept.get(u.id) ?? null, deleted: !!u.deletedAt })),
    ...deleted.filter((d) => !live.some((u) => u.id === d.id)).map((d) => ({ ...d, deleted: true })),
  ];
}

type Target = {
  where: Prisma.ContentOriginWhereInput;
  /** The accounts the search names; null when it names one item, such as a post. */
  accountIds: string[] | null;
  postId: string | null;
  matchedAccounts: number | null;
};

/** Which rows a search means, and which accounts it names, if any. */
async function resolve(q: string): Promise<Target | null> {
  const lookup = parseEvidenceQuery(q);
  if (!lookup || lookup.kind === "hash") return null;
  switch (lookup.kind) {
    case "post":
      return { where: { targetId: lookup.postId }, accountIds: null, postId: lookup.postId, matchedAccounts: null };
    case "id": {
      const isAccount = (await accountsById(prisma, [lookup.id])).length > 0;
      return {
        where: { OR: [{ targetId: lookup.id }, { userId: lookup.id }] },
        accountIds: isAccount ? [lookup.id] : null,
        postId: null,
        matchedAccounts: null,
      };
    }
    case "email":
    case "username": {
      const ids = await accountIds(lookup.kind, lookup.kind === "email" ? lookup.email : lookup.username);
      return { where: { userId: { in: ids } }, accountIds: ids, postId: null, matchedAccounts: ids.length };
    }
  }
}

type Lookup = { target: Target; where: Prisma.ContentOriginWhereInput; bounds: Bounds; q: string; reason: string } & Period;

/** Who may look, what they typed, and what it means. Reads no records yet. */
async function openLookup(actorId: string, input: unknown): Promise<ServiceResult<Lookup>> {
  if (!(await isGlobalModerator(actorId))) return NOT_FOUND();
  const parsed = RecordLookupSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Give a search and a reason.");
  const { q, reason, from, to } = parsed.data;
  const target = await resolve(q);
  if (!target) return fail("INVALID", "Search by username, email, post link or id.");
  const bounds = periodBounds({ from, to });
  const where = { AND: [target.where, { createdAt: { gte: bounds.start, lt: bounds.end } }] };
  return ok("Search read.", { target, where, bounds, q, reason, from, to });
}

/**
 * One fixed view of the database for a whole lookup or export, so that new
 * records and the daily expiry can't change it halfway.
 */
const snapshot = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>) =>
  prisma.$transaction(work, { isolationLevel: "RepeatableRead", timeout: RECORD_READ_TIMEOUT_MS });

const singleId = (ids: string[] | null) => (ids?.length === 1 ? ids[0] : null);

/** Activity records by username, email, post link or id. Reason required; logged. */
export async function lookUpActivityRecords(actorId: string, input: unknown): Promise<ServiceResult<RecordLookup>> {
  const opened = await openLookup(actorId, input);
  if (!opened.ok) return opened;
  const { target, where, bounds, q, reason, from, to } = opened.data;

  return guard("lookUpActivityRecords", "The records could not be loaded.", () =>
    snapshot(async (tx) => {
      const total = await tx.contentOrigin.count({ where });
      const rows = await tx.contentOrigin.findMany({ where, orderBy: NEWEST_FIRST, take: EVIDENCE_LIMITS.recordsShown });
      const people = await accountsById(tx, [...new Set([...rows.map((r) => r.userId), ...(target.accountIds ?? [])])]);
      const byId = new Map(people.map((a) => [a.id, a]));
      const sessions = await accountSessions(tx, people.filter((a) => target.accountIds?.includes(a.id)), bounds);
      const holds = await activeHolds(tx);
      const held = { users: new Set(holds.users), content: new Set(holds.content) };

      // Logged before anything is shown: no log, no results.
      await recordEvidenceAccess(tx, actorId, {
        action: "RECORD_LOOKUP",
        targetUserId: singleId(target.accountIds),
        targetPostId: target.postId,
        details: {
          query: q,
          reason,
          from: from ?? null,
          to: to ?? null,
          total,
          found: rows.length,
          recordIds: rows.map((r) => r.id),
          sessionIds: sessions.map((s) => s.id),
        },
      });

      return ok("Records loaded.", {
        userId: singleId(target.accountIds),
        matchedAccounts: target.matchedAccounts,
        sessions,
        retentionDays: legalRecordRetentionDays(),
        total,
        records: rows.map((r) => ({
          id: r.id,
          action: r.action,
          targetId: r.targetId,
          userId: r.userId,
          username: byId.get(r.userId)?.username ?? null,
          accountDeleted: byId.get(r.userId)?.deleted ?? true,
          client: r.client,
          sessionId: r.webSessionId ?? r.mobileSessionId,
          ip: r.ip,
          port: r.port,
          userAgent: r.userAgent,
          createdAt: r.createdAt,
          held: held.users.has(r.userId) || held.content.has(r.targetId),
        })),
      });
    })
  );
}

/** Every matching row, newest first, read in batches that continue after the last row's time and id. */
async function readAll(db: Db, where: Prisma.ContentOriginWhereInput, batch: number) {
  const rows: Awaited<ReturnType<typeof db.contentOrigin.findMany>> = [];
  for (;;) {
    const last = rows.at(-1);
    const page = await db.contentOrigin.findMany({
      where: last
        ? {
            AND: [
              where,
              // The first line lets the index skip what was read already.
              { createdAt: { lte: last.createdAt } },
              { OR: [{ createdAt: { lt: last.createdAt } }, { id: { lt: last.id } }] },
            ],
          }
        : where,
      orderBy: NEWEST_FIRST,
      take: batch,
    });
    for (const row of page) rows.push(row);
    if (page.length < batch) return rows;
  }
}

/** The last four are filled in for sign-ins only. */
const CSV_COLUMNS = [
  "time_utc", "action", "target_id", "user_id", "username", "client", "session_id", "ip", "port", "user_agent",
  "last_used_utc", "last_ip", "ended_utc", "end_reason",
];

const csvCell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
  // Quote everything, and neutralise spreadsheet formulas.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};
const csvRow = (cells: unknown[]) => cells.map(csvCell).join(",");

/** What the file says about itself, one `#` line each: what was asked for and how much was found (#414). */
function csvHeader(lookup: Lookup, accounts: Account[], records: number, sessions: number): string[] {
  const { target } = lookup;
  const names = accounts.map((a) => `${a.username ? `u/${a.username}` : "no username"} (${a.id}${a.deleted ? ", deleted" : ""})`);
  return [
    `AreSocial activity records for "${lookup.q}"`,
    ...(target.matchedAccounts && target.matchedAccounts > 1 ? [severalAccountsText(target.matchedAccounts)] : []),
    `Accounts: ${target.accountIds ? names.join("; ") || "none matched this search" : "not an account search"}`,
    `Period: ${recordPeriodText(lookup) ?? "all dates"}`,
    `Exported: ${new Date().toISOString()}. Times in the rows are UTC.`,
    `Reason: ${lookup.reason}`,
    `Activity records: ${records}`,
    `Sign-ins: ${target.accountIds ? sessions : "not included, because the search was not for an account"}`,
    `Records older than ${legalRecordRetentionDays()} days are deleted unless they are on legal hold.`,
  ].map((line) => `# ${line.replace(/[\r\n]+/g, " ")}`);
}

const SHORTER_PERIOD = "If this happens again, choose a shorter period.";

/**
 * Every matching record as a CSV file, e.g. to hand to the authorities.
 * Never cut off (#414): above the limit it is refused. Logged as an export,
 * with the file's SHA-256, before the file is handed out.
 */
export async function exportActivityRecords(
  actorId: string,
  input: unknown,
  /** Smaller in tests. */
  { limit = EVIDENCE_LIMITS.recordsExported, batch = RECORD_BATCH }: { limit?: number; batch?: number } = {}
): Promise<ServiceResult<{ filename: string; csv: string }>> {
  const opened = await openLookup(actorId, input);
  if (!opened.ok) return opened;
  const { target, where, bounds, q, reason, from, to } = opened.data;

  const result = await guard("exportActivityRecords", `The records could not be exported. ${SHORTER_PERIOD}`, () =>
    snapshot(async (tx) => {
      const total = await tx.contentOrigin.count({ where });
      if (total > limit) {
        return fail(
          "INVALID",
          `${exactCount(total)} records match, and one export holds at most ${exactCount(limit)}. Choose a shorter period and export it in parts.`
        );
      }
      const rows = await readAll(tx, where, batch);
      if (rows.length !== total) throw new Error(`Read ${rows.length} of ${total} activity records`);
      const people = await accountsById(tx, [...new Set([...rows.map((r) => r.userId), ...(target.accountIds ?? [])])]);
      const usernames = new Map(people.map((a) => [a.id, a.username]));
      const searched = people.filter((a) => target.accountIds?.includes(a.id));
      const sessions = await accountSessions(tx, searched, bounds);

      const lines = [
        ...csvHeader(opened.data, searched, rows.length, sessions.length),
        CSV_COLUMNS.join(","),
        ...rows.map((r) =>
          csvRow([
            r.createdAt, r.action, r.targetId, r.userId, usernames.get(r.userId), r.client,
            r.webSessionId ?? r.mobileSessionId, r.ip, r.port, r.userAgent, null, null, null, null,
          ])
        ),
        // Sign-ins (#266): the session id is the target; ip is the sign-in address.
        ...sessions.map((s) =>
          csvRow([
            s.signedInAt, s.kind === "web" ? "WEB_SIGN_IN" : "APP_SIGN_IN", s.id, s.userId, s.username, s.kind === "web" ? "WEB" : "MOBILE",
            s.id, s.signInIp, null, s.client, s.lastUsedAt, s.lastIp, s.endedAt, s.endReason,
          ])
        ),
      ];
      const csv = `${lines.join("\r\n")}\r\n`;

      // Counts and the file's hash, not every id: log entries are kept forever.
      await recordEvidenceAccess(tx, actorId, {
        action: "RECORD_EXPORT",
        sha256: createHash("sha256").update(csv).digest("hex"),
        targetUserId: singleId(target.accountIds),
        targetPostId: target.postId,
        details: { query: q, reason, from: from ?? null, to: to ?? null, total, found: rows.length, sessions: sessions.length },
      });

      const stamp = new Date().toISOString().slice(0, 10);
      return ok(
        `Exported ${countLabel(rows.length, "activity record")} and ${countLabel(sessions.length, "sign-in")}.`,
        { filename: `activity-records-${stamp}.csv`, csv }
      );
    })
  );
  // Out of time looks the same as a busy database (#388): give the advice either way.
  return !result.ok && result.code === "UNAVAILABLE" ? fail("UNAVAILABLE", `${result.error} ${SHORTER_PERIOD}`) : result;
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

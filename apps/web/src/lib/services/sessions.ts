import type { DeviceSession, SessionKind, SignedOutReason } from "@aresocial/shared/sessions";
import type { Prisma } from "@/generated/prisma/client";
import type { SessionEnd } from "@/generated/prisma/enums";
import { lookupIp } from "@/lib/geoip";
import { prisma } from "@/lib/prisma";
import { UNKNOWN_IP } from "@/lib/request-ip";
import { lockAccount } from "@/lib/services/account-tokens";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import { hashEmailToken, newEmailToken } from "@/lib/tokens";
import { browserLabel, parseUserAgent, storedUserAgent } from "@/lib/user-agent";

/**
 * Every place an account is signed in, web and mobile (#266).
 *
 * Web sessions are JWTs that carry a WebSession id (`sid`); mobile sessions
 * are MobileSession rows behind their refresh tokens (#160). Both are looked
 * up by primary key on every request, so ending one works on its next
 * request. Ended rows are kept (revokedAt set) for the legal retention
 * period (#267): Devices shows active sessions only.
 */

/** How long a browser session lasts without being used; also Auth.js's session maxAge. */
export const WEB_SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;

/** lastUsedAt is written at most this often, so not every request writes. */
export const WEB_SESSION_TOUCH_MS = 5 * 60_000;

/** The request behind a sign-in or a session check. */
export type ClientInfo = { ip: string | null; userAgent: string | null };

/** The rate-limit fallback address isn't a real one: store nothing instead. */
const realIp = (ip: string | null | undefined) => (ip && ip !== UNKNOWN_IP ? ip : null);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

/** Where an address is, as columns of a session row. */
export async function locationColumns(ip: string | null | undefined) {
  const address = realIp(ip);
  return { lastIp: address, ...(await lookupIp(address)) };
}

/* ── Web sessions ────────────────────────────────────────────────────────── */

/**
 * Records a browser sign-in; the id goes in the token as `sid`. Null when
 * the account's sessions were ended after the sign-in was checked, at
 * `sessionVersion` (#396). The lock makes a change that ends them wait for
 * this row, or this wait for the change.
 */
export async function startWebSession(userId: string, client: ClientInfo, sessionVersion: number): Promise<string | null> {
  const location = await locationColumns(client.ip);
  return prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    const user = await tx.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
    if (user?.sessionVersion !== sessionVersion) return null;
    const row = await tx.webSession.create({
      data: { userId, signInIp: location.lastIp, ...location, userAgent: storedUserAgent(client.userAgent) },
      select: { id: true },
    });
    return row.id;
  });
}

/**
 * Whether a browser's session is still active, on every server auth()
 * call. A missing, ended, idle-expired or someone else's row means signed
 * out. Notes the visit (time, and address when it changed), throttled.
 */
export async function checkWebSession(
  sid: unknown,
  userId: string,
  client: ClientInfo,
  now = new Date()
): Promise<boolean> {
  if (!isUuid(sid)) return false;
  const row = await prisma.webSession.findUnique({
    where: { id: sid },
    select: { userId: true, revokedAt: true, lastUsedAt: true, lastIp: true },
  });
  if (!row || row.revokedAt || row.userId !== userId) return false;
  if (now.getTime() - row.lastUsedAt.getTime() > WEB_SESSION_MAX_AGE_S * 1000) return false;

  const ip = realIp(client.ip);
  const moved = ip !== null && ip !== row.lastIp;
  if (moved || now.getTime() - row.lastUsedAt.getTime() >= WEB_SESSION_TOUCH_MS) {
    await prisma.webSession.updateMany({
      where: { id: sid, revokedAt: null },
      data: { lastUsedAt: now, ...(moved ? await locationColumns(ip) : {}) },
    });
  }
  return true;
}

/**
 * Whether a session is still signed in, without noting a visit: for a live
 * event stream (#59), which checks before every event (#458). `kind` is how
 * it signed in.
 */
export async function sessionStillActive(kind: SessionKind, sessionId: unknown, userId: string): Promise<boolean> {
  if (!isUuid(sessionId)) return false;
  if (kind === "web") {
    const row = await prisma.webSession.findUnique({ where: { id: sessionId }, select: { userId: true, revokedAt: true } });
    return !!row && !row.revokedAt && row.userId === userId;
  }
  const row = await prisma.mobileSession.findUnique({
    where: { id: sessionId },
    select: { userId: true, revokedAt: true, sessionVersion: true, user: { select: { sessionVersion: true } } },
  });
  return !!row && !row.revokedAt && row.userId === userId && row.sessionVersion === row.user.sessionVersion;
}

/** Ends one browser session, e.g. when it signs out. */
export async function endWebSession(sid: unknown, reason: SessionEnd): Promise<void> {
  if (!isUuid(sid)) return;
  await prisma.webSession.updateMany({ where: { id: sid, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: reason } });
}

/** Why a browser's session ended, for the "signed out" message (#303). Null when unknown or not this user's. */
export async function webSessionEndReason(sid: unknown, userId: string): Promise<SignedOutReason | null> {
  if (!isUuid(sid)) return null;
  const row = await prisma.webSession.findUnique({ where: { id: sid }, select: { userId: true, revokedReason: true } });
  return row && row.userId === userId ? signedOutReason(row.revokedReason) : null;
}

/* ── Both kinds ──────────────────────────────────────────────────────────── */

/**
 * `updateMany` arguments that end every active session of a user, for
 * `webSession` and `mobileSession` alike, so callers can end both in their
 * own transaction. `exceptId` keeps one session (the one asking).
 */
export function endSessionsArgs(userId: string, reason: SessionEnd, exceptId?: string | null) {
  return {
    where: { userId, revokedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) },
    data: { revokedAt: new Date(), revokedReason: reason },
  };
}

/** How long a "This wasn't me" link works (#266). */
export const NOT_ME_TTL_DAYS = 14;
export const NOT_ME_TTL_MS = NOT_ME_TTL_DAYS * 86_400_000;

/** A session's "This wasn't me" token, for a sign-in or change at `since`. Only its hash is stored. */
export const notMeColumns = (token: string, since: Date) => ({
  notMeTokenHash: hashEmailToken(token),
  notMeExpiresAt: new Date(since.getTime() + NOT_ME_TTL_MS),
});

/**
 * A fresh "This wasn't me" token for a session, for an email about a change
 * it made at `since` (#348). It replaces the session's earlier token: the
 * newest email holds the working link, and an older one says it has expired.
 * Null when the session has ended or isn't the user's.
 */
export async function issueNotMeToken(kind: SessionKind | undefined, sessionId: string | undefined, userId: string, since = new Date()) {
  if (!kind || !sessionId) return null;
  const token = newEmailToken();
  const update = { where: { id: sessionId, userId, revokedAt: null }, data: notMeColumns(token, since) };
  const { count } = kind === "web" ? await prisma.webSession.updateMany(update) : await prisma.mobileSession.updateMany(update);
  return count > 0 ? token : null;
}

/** Uses up every "This wasn't me" link of the account (#266), so an old email can't undo what came after it. */
export async function clearNotMeLinks(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  const links = { where: { userId, notMeTokenHash: { not: null } }, data: { notMeTokenHash: null, notMeExpiresAt: null } };
  await tx.webSession.updateMany(links);
  await tx.mobileSession.updateMany(links);
}

/** What the client is told about an ended session (#303): the reason, never where or by whom. */
export function signedOutReason(end: SessionEnd | null | undefined): SignedOutReason | null {
  switch (end) {
    case "PASSWORD_CHANGED":
      return "password_changed";
    case "TWO_FACTOR_CHANGED":
      return "two_factor_changed";
    case "REVOKED":
    case "LOGOUT_ALL":
    case "NOT_ME":
      return "signed_out_elsewhere";
    default:
      return null;
  }
}

/** The session making a request: "This device", and the one "Sign out all" keeps. */
export type CurrentSession = { kind: SessionKind; id: string } | null;

const PLATFORM_LABEL = { IOS: "iOS", ANDROID: "Android" } as const;

/** Active sessions, newest activity first. */
export async function listSessions(userId: string, current: CurrentSession = null): Promise<DeviceSession[]> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  if (!user) return [];
  const idleSince = new Date(Date.now() - WEB_SESSION_MAX_AGE_S * 1000);
  const place = { lastIp: true, city: true, country: true, network: true, createdAt: true, lastUsedAt: true, id: true } as const;

  const [web, mobile] = await Promise.all([
    prisma.webSession.findMany({
      where: { userId, revokedAt: null, lastUsedAt: { gt: idleSince } },
      select: { ...place, userAgent: true },
    }),
    prisma.mobileSession.findMany({
      // Sessions from before a password change are over even if not yet marked.
      where: { userId, revokedAt: null, sessionVersion: user.sessionVersion },
      select: { ...place, deviceName: true, platform: true },
    }),
  ]);

  const isCurrent = (kind: SessionKind, id: string) => current?.kind === kind && current.id === id;
  const common = (row: (typeof web)[number] | (typeof mobile)[number]) => ({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt.toISOString(),
    ip: row.lastIp,
    city: row.city,
    country: row.country,
    network: row.network,
  });

  return [
    ...web.map((row) => ({
      ...common(row),
      kind: "web" as const,
      label: browserLabel(row.userAgent),
      platform: parseUserAgent(row.userAgent).os,
      current: isCurrent("web", row.id),
    })),
    ...mobile.map((row) => ({
      ...common(row),
      kind: "mobile" as const,
      label: row.deviceName,
      platform: PLATFORM_LABEL[row.platform],
      current: isCurrent("mobile", row.id),
    })),
  ].sort((a, b) => Number(b.current) - Number(a.current) || b.lastUsedAt.localeCompare(a.lastUsedAt));
}

const NOT_SIGNED_IN = "That device isn't signed in.";

/** Settings → Devices: signs one session out. */
export async function endSession(userId: string, kind: unknown, sessionId: unknown): Promise<ServiceResult> {
  if ((kind !== "web" && kind !== "mobile") || !isUuid(sessionId)) return fail("NOT_FOUND", NOT_SIGNED_IN);
  const where = { id: sessionId, userId, revokedAt: null };
  const data = { revokedAt: new Date(), revokedReason: "REVOKED" as const };
  const { count } =
    kind === "web"
      ? await prisma.webSession.updateMany({ where, data })
      : await prisma.mobileSession.updateMany({ where, data });
  return count > 0 ? ok("Device signed out.") : fail("NOT_FOUND", NOT_SIGNED_IN);
}

/** Settings → Devices "Sign out all": every web and mobile session except the one asking. */
export async function endOtherSessions(userId: string, current: CurrentSession): Promise<ServiceResult> {
  const [web, mobile] = await prisma.$transaction([
    prisma.webSession.updateMany(endSessionsArgs(userId, "LOGOUT_ALL", current?.kind === "web" ? current.id : null)),
    prisma.mobileSession.updateMany(endSessionsArgs(userId, "LOGOUT_ALL", current?.kind === "mobile" ? current.id : null)),
  ]);
  const count = web.count + mobile.count;
  return ok(count === 1 ? "1 device signed out." : `${count} devices signed out.`);
}

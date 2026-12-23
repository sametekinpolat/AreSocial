import { createHmac, timingSafeEqual } from "node:crypto";
import type { JWT } from "next-auth/jwt";
import { prisma } from "@/lib/prisma";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { checkWebSession, startWebSession, type ClientInfo } from "@/lib/services/sessions";
import { sendSignInAlert } from "@/lib/services/not-me";
import type { SignInTwoFactorNote } from "@/lib/mail";

/**
 * Signs other sessions out after a password reset or change.
 *
 * Sessions are JWTs, so there is no row to delete. Instead every token
 * carries the account's `sessionVersion` from sign-in, and resetting or
 * changing the password raises the version. The `jwt` callback in auth.ts
 * (Node only: the proxy has no Prisma) compares the two every
 * `AUTH_LIMITS.sessionRecheckMinutes` and drops a token whose version is old.
 *
 * A settings password change keeps the session that made it: the change
 * returns a short-lived proof, and the server action hands it to NextAuth's
 * `unstable_update()` so its token can move to the new version. Without the
 * proof, `update()` from an old token is refused like any other request.
 *
 * Each token also names its WebSession row (`sid`, #266), checked on every
 * call rather than every few minutes: ending one browser from Settings →
 * Devices works on its next request. Tokens without a row are refused.
 */

const RECHECK_MS = AUTH_LIMITS.sessionRecheckMinutes * 60_000;
const PROOF_TTL_MS = AUTH_LIMITS.sessionProofTtlMinutes * 60_000;

/** Prisma `data` that signs every existing session out. */
export const RAISE_SESSION_VERSION = { sessionVersion: { increment: 1 } } as const;

function sign(userId: string, version: number, issuedAt: number) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`session-version:${userId}:${version}:${issuedAt}`).digest("base64url");
}

/** Lets the session that changed the password move its token to `version`. */
export function issueSessionProof(userId: string, version: number, now = Date.now()): string {
  return `${version}.${now}.${sign(userId, version, now)}`;
}

function proofVersion(userId: string, proof: unknown, now: number): number | null {
  if (typeof proof !== "string") return null;
  const [v, t, mac] = proof.split(".");
  const version = Number(v);
  const issuedAt = Number(t);
  if (!Number.isInteger(version) || !Number.isInteger(issuedAt) || !mac) return null;
  if (now - issuedAt > PROOF_TTL_MS || issuedAt > now + 60_000) return null;
  const expected = Buffer.from(sign(userId, version, issuedAt));
  const given = Buffer.from(mac);
  return expected.length === given.length && timingSafeEqual(expected, given) ? version : null;
}

type JwtEvent = {
  /** Set only on sign-in. */
  signedIn: boolean;
  /**
   * On sign-in: the account's version when the sign-in was checked (#396).
   * If it has been raised since, the sign-in is refused.
   */
  sessionVersion?: number;
  trigger?: "signIn" | "signUp" | "update";
  /** The payload of `update()`; untrusted. Only its signed `sessionProof` is read. */
  session?: unknown;
  now?: number;
  /** The request: recorded on sign-in, and as the session's latest address. */
  client?: ClientInfo;
  /**
   * On sign-in: the browser's session before this sign-in, if it had one.
   * Connecting a provider in Settings signs in again (#147); the browser
   * keeps its session instead of starting a second one, and no new sign-in
   * email is sent.
   */
  previousSid?: unknown;
  /** On sign-in: send the new sign-in email (#266). Off right after sign-up. */
  notify?: boolean;
  /** On sign-in: how the second step was passed, for that email (#348). */
  twoFactorNote?: SignInTwoFactorNote;
  /** checkWebSession, possibly memoised for the request (auth.ts). */
  checkWebSession?: typeof checkWebSession;
};

const NO_CLIENT: ClientInfo = { ip: null, userAgent: null };

/**
 * Checks a token against the account. Returns the token to keep (with fresh
 * identity fields after `update()`), or null to end the session.
 */
export async function checkSessionToken(token: JWT, event: JwtEvent): Promise<JWT | null> {
  if (!token.id) return token;
  const now = event.now ?? Date.now();

  if (event.signedIn) {
    const row = await prisma.user.findUnique({
      where: { id: token.id },
      select: { image: true, sessionVersion: true, deletionScheduledAt: true },
    });
    if (!row) return null;
    const checkedVersion = event.sessionVersion ?? row.sessionVersion;
    if (checkedVersion !== row.sessionVersion) return null;
    // authorize() returns no image; read here, it covers every way to sign in.
    token.picture = row.image;
    token.sessionVersion = row.sessionVersion;
    token.deletionScheduledAt = row.deletionScheduledAt?.toISOString();
    token.checkedAt = now;
    const client = event.client ?? NO_CLIENT;
    if (event.previousSid && (await checkWebSession(event.previousSid, token.id, client, new Date(now)))) {
      token.sid = event.previousSid as string;
      return token;
    }
    const sid = await startWebSession(token.id, client, checkedVersion);
    if (!sid) return null;
    token.sid = sid;
    if (event.notify !== false) await sendSignInAlert("web", token.sid, new Date(now), event.twoFactorNote);
    return token;
  }

  // Every request: an ended, missing or pre-#266 session is signed out.
  const sessionActive = await (event.checkWebSession ?? checkWebSession)(
    token.sid,
    token.id,
    event.client ?? NO_CLIENT,
    new Date(now)
  );
  if (!sessionActive) return null;

  const isUpdate = event.trigger === "update";
  if (!isUpdate && token.checkedAt !== undefined && now - token.checkedAt < RECHECK_MS) return token;

  const fresh = await prisma.user.findUnique({
    where: { id: token.id },
    select: {
      name: true,
      email: true,
      image: true,
      username: true,
      mustSetPassword: true,
      mustChooseUsername: true,
      sessionVersion: true,
      deletionScheduledAt: true,
    },
  });
  if (!fresh) return null;

  // Tokens from before this check existed carry no version: they match 0.
  if ((token.sessionVersion ?? 0) !== fresh.sessionVersion) {
    const proof = isUpdate ? (event.session as { sessionProof?: unknown } | null)?.sessionProof : undefined;
    if (proofVersion(token.id, proof, now) !== fresh.sessionVersion) return null;
  }
  token.sessionVersion = fresh.sessionVersion;
  token.checkedAt = now;
  // The onboarding gates read these, so they always come from the database,
  // never from the update() payload, which the browser controls (#198).
  // Sessions from before #140 learn here that their username must change, a
  // newly chosen one reaches the token on the next update(), and so does a
  // password set on /onboarding/set-password.
  token.mustChooseUsername = fresh.mustChooseUsername;
  token.mustSetPassword = fresh.mustSetPassword;
  token.username = fresh.username ?? undefined;
  // Requesting deletion signs every session out; cancelling it calls
  // update() from the deletion screen, which lands here (#144).
  token.deletionScheduledAt = fresh.deletionScheduledAt?.toISOString();

  // Identity fields come from the database too, never from the payload. The
  // client calls update() after a settings change; a change made in the app
  // or another browser arrives with the next recheck.
  token.name = fresh.name;
  token.email = fresh.email;
  token.picture = fresh.image;
  return token;
}

/** Whose session a browser's cookie holds, and whether it still counts. */
export type BrowserSession =
  | { status: "none" }
  | { status: "ended"; userId: string }
  /** Still signed in, but the account waits for deletion (#144): it can only cancel. */
  | { status: "deleting"; userId: string }
  | { status: "active"; userId: string; sid: string };

/**
 * The full session check for a decoded cookie, outside auth(): connecting a
 * provider (#392) happens inside Auth.js's own callback, which only decodes
 * the cookie. A cookie that decodes may belong to a session that has ended.
 *
 * `sessionVersion` is compared now, not up to `sessionRecheckMinutes` later.
 * Errors are thrown, so a caller can't take "couldn't check" for an answer.
 */
export async function checkBrowserSession(token: JWT | null, client: ClientInfo = NO_CLIENT): Promise<BrowserSession> {
  if (!token?.id) return { status: "none" };
  const userId = token.id;
  const checked = await checkSessionToken({ ...token, checkedAt: undefined }, { signedIn: false, client });
  if (!checked?.sid) return { status: "ended", userId };
  if (checked.deletionScheduledAt) return { status: "deleting", userId };
  return { status: "active", userId, sid: checked.sid };
}

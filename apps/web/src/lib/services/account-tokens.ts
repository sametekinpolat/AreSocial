import type { Prisma } from "@/generated/prisma/client";

/**
 * The emailed links that can change an existing account (#395). They live in
 * VerificationToken next to sign-up tokens, whose identifier is a bare email;
 * a prefix and the account's id tell these apart.
 *
 * A new kind of link belongs in `cancelPendingLinks` too, so that securing an
 * account ends it.
 */

type Tx = Prisma.TransactionClient;

export type ChangeKind = "contact" | "membership";

const CHANGE_PREFIX: Record<ChangeKind, string> = {
  contact: "email-change:",
  // Changing the university address (#274) uses the same link and page.
  membership: "membership-change:",
};
const STAFF_VERIFY_PREFIX = "staff-verify:";
const RESET_PREFIX = "password-reset:";

/** Splits `<prefix><first>:<rest>`; null when a part is missing. */
function split(identifier: string, prefix: string) {
  if (!identifier.startsWith(prefix)) return null;
  const body = identifier.slice(prefix.length);
  const at = body.indexOf(":");
  return at > 0 && at < body.length - 1 ? { first: body.slice(0, at), rest: body.slice(at + 1) } : null;
}

// ─── Address changes ─────────────────────────────────────────────────────────

export const changeIdentifier = (kind: ChangeKind, userId: string, email: string) => `${CHANGE_PREFIX[kind]}${userId}:${email}`;

/** Matches the account's pending changes of one kind, whatever the new address. */
export const pendingChange = (kind: ChangeKind, userId: string) => ({
  identifier: { startsWith: `${CHANGE_PREFIX[kind]}${userId}:` },
});

export function parseChangeIdentifier(identifier: string) {
  for (const kind of ["contact", "membership"] as const) {
    const parts = split(identifier, CHANGE_PREFIX[kind]);
    if (parts) return { kind, userId: parts.first, email: parts.rest };
  }
  return null;
}

// ─── Staff verification (#138) ───────────────────────────────────────────────

export const staffVerifyIdentifier = (userId: string, badgeId: string, email: string) =>
  `${STAFF_VERIFY_PREFIX}${userId}:${badgeId}:${email}`;

export const pendingStaffVerification = (userId: string) => ({
  identifier: { startsWith: `${STAFF_VERIFY_PREFIX}${userId}:` },
});

export function parseStaffVerifyIdentifier(identifier: string) {
  const user = split(identifier, STAFF_VERIFY_PREFIX);
  const badge = user && split(user.rest, "");
  return badge ? { userId: user.first, badgeId: badge.first, email: badge.rest } : null;
}

// ─── Password reset (#36) ────────────────────────────────────────────────────

export const resetIdentifier = (userId: string) => `${RESET_PREFIX}${userId}`;

export const parseResetIdentifier = (identifier: string) =>
  identifier.startsWith(RESET_PREFIX) ? identifier.slice(RESET_PREFIX.length) : null;

/**
 * Reset links went to the contact address: when it changes, whoever reads
 * the old mailbox must not be able to use them (#394).
 */
export async function cancelResetLinks(tx: Tx, userId: string): Promise<void> {
  await tx.verificationToken.deleteMany({ where: { identifier: resetIdentifier(userId) } });
}

// ─── Confirming ──────────────────────────────────────────────────────────────

/** Said when someone confirms a link that another account asked for (#393). */
export const WRONG_LINK_ACCOUNT = "This link is for another account. Log in to the account that asked for it.";

// ─── Securing an account ─────────────────────────────────────────────────────

/**
 * Locks the account's row until the transaction ends. Whatever claims or
 * cancels the account's links together with other changes takes this lock
 * first, so opening a link during a reset waits instead of deadlocking.
 */
export async function lockAccount(tx: Tx, userId: string): Promise<void> {
  await tx.$executeRaw`SELECT 1 FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
}

/**
 * Ends every emailed link that could still change the account: address
 * changes, staff verification and password resets. Call it, with the account
 * locked, wherever sessions end because someone else may have had access.
 * Returns whether an address change was still waiting, so the user can be told.
 */
export async function cancelPendingLinks(tx: Tx, userId: string, now = new Date()): Promise<{ addressChange: boolean }> {
  const changes = [pendingChange("contact", userId), pendingChange("membership", userId)];
  const { count } = await tx.verificationToken.deleteMany({ where: { OR: changes, expires: { gt: now } } });
  await tx.verificationToken.deleteMany({
    where: { OR: [...changes, pendingStaffVerification(userId), { identifier: resetIdentifier(userId) }] },
  });
  return { addressChange: count > 0 };
}

/** Added to the message of a password change or reset that cancelled an address change. */
export const ADDRESS_CHANGE_CANCELLED = "Your pending email change was cancelled.";

import { BadgeCategory, BadgeSource, ModActionType, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sendStaffVerificationEmail } from "@/lib/mail";
import { checkRateLimit, emailRateLimit } from "@/lib/rate-limit";
import { staffEmailDomains } from "@/lib/staff-domains";
import { deleteExpiredTokens, hashEmailToken, newEmailToken } from "@/lib/tokens";
import { fail, guard, invalid, isUniqueViolation, ok, type ServiceResult } from "@/lib/services/result";
import { parseStaffVerifyIdentifier, pendingStaffVerification, staffVerifyIdentifier, WRONG_LINK_ACCOUNT } from "@/lib/services/account-tokens";
import { listActiveBadges, logBadgeAction } from "@/lib/services/badges";
import { badgeDisplaySelect } from "@/lib/queries/badges";
import { EMAIL_LINK_TEXT, type EmailLinkDetails } from "@aresocial/shared/email-links";
import { BADGE_LIMITS, StaffVerificationSchema, isStaffEmail, toBadgeDisplay, type BadgeDisplay } from "@aresocial/shared/badges";
import { z } from "zod";

/*
 * Self-service staff verification (#138). A user picks a university staff
 * title and proves a staff email address, either because their verified
 * account email is already on a staff domain or by confirming a link sent to
 * the staff address (#393). One staff address verifies one account
 * (UserBadge.verifiedEmail is unique), and a revoked address can't be used
 * again. Nothing here lets a user remove their own title.
 */

/** Said for an address that another account verified or that was revoked; it never names the account. */
const EMAIL_UNAVAILABLE = "This staff email can't be used to verify this account. If you think that's wrong, contact the moderators.";

type Tx = Prisma.TransactionClient;

export type StaffVerificationState = {
  /** False when no staff domains are configured: the card explains that only moderators assign titles. */
  enabled: boolean;
  domains: string[];
  titles: BadgeDisplay[];
  /** The user's current staff title, if any. */
  current: (BadgeDisplay & { selfVerified: boolean }) | null;
  /** A link waiting to be confirmed: the address it went to and the title it grants. */
  pending: { email: string; badgeId: string; expires: Date } | null;
};

export async function getStaffVerificationState(userId: string): Promise<StaffVerificationState> {
  const domains = staffEmailDomains();
  const [titles, held, token] = await Promise.all([
    listActiveBadges(BadgeCategory.UNIVERSITY_STAFF),
    prisma.userBadge.findFirst({
      where: { userId, badge: { category: BadgeCategory.UNIVERSITY_STAFF } },
      select: { source: true, badge: { select: badgeDisplaySelect } },
    }),
    prisma.verificationToken.findFirst({
      where: { ...pendingStaffVerification(userId), expires: { gt: new Date() } },
      select: { identifier: true, expires: true },
    }),
  ]);
  const parsed = token ? parseStaffVerifyIdentifier(token.identifier) : null;
  return {
    enabled: domains.length > 0,
    domains,
    titles,
    current: held ? { ...toBadgeDisplay(held.badge), selfVerified: held.source === BadgeSource.SELF_VERIFIED } : null,
    pending: parsed && token ? { email: parsed.email, badgeId: parsed.badgeId, expires: token.expires } : null,
  };
}

/** Why `email` can't verify `userId`, or null when it can. */
async function emailProblem(tx: Tx | typeof prisma, userId: string, email: string): Promise<string | null> {
  const [revoked, holder] = await Promise.all([
    tx.revokedStaffEmail.findUnique({ where: { email }, select: { email: true } }),
    tx.userBadge.findUnique({ where: { verifiedEmail: email }, select: { userId: true } }),
  ]);
  if (revoked) return EMAIL_UNAVAILABLE;
  if (holder && holder.userId !== userId) return EMAIL_UNAVAILABLE;
  return null;
}

async function activeStaffTitle(tx: Tx | typeof prisma, badgeId: string) {
  const badge = await tx.badge.findUnique({
    where: { id: badgeId },
    select: { id: true, name: true, active: true, category: true },
  });
  return badge?.active && badge.category === BadgeCategory.UNIVERSITY_STAFF ? badge : null;
}

/**
 * Gives `userId` the staff title `badgeId`, verified by `email`. Replaces
 * any staff title they hold (one per user) and records the address.
 */
async function grant(userId: string, badge: { id: string; name: string }, email: string): Promise<ServiceResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      // Checked again inside the lock: a revoke or another account may have come first.
      const problem = await emailProblem(tx, userId, email);
      if (problem) return fail("CONFLICT", problem);
      const current = await tx.userBadge.findFirst({
        where: { userId, badge: { category: BadgeCategory.UNIVERSITY_STAFF } },
        select: { id: true, badge: { select: { name: true } } },
      });
      const data = {
        badgeId: badge.id,
        source: BadgeSource.SELF_VERIFIED,
        grantedById: null,
        verifiedEmail: email,
        grantedAt: new Date(),
      };
      if (current) await tx.userBadge.update({ where: { id: current.id }, data });
      else await tx.userBadge.create({ data: { userId, ...data } });
      await logBadgeAction(tx, userId, ModActionType.ASSIGN_BADGE, badge, {
        targetUserId: userId,
        details: { selfVerified: true, ...(current ? { replaced: current.badge.name } : {}) },
      });
      return ok(`You're verified as ${badge.name}.`);
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("CONFLICT", EMAIL_UNAVAILABLE);
    throw error;
  }
}

/**
 * Starts verification. Grants the title at once when the staff address is
 * the account's verified email or its proven university address (#274);
 * otherwise emails a link to it.
 */
export async function requestStaffVerification(
  userId: string,
  input: unknown
): Promise<ServiceResult<{ granted: boolean }>> {
  const domains = staffEmailDomains();
  if (!domains.length) return fail("FORBIDDEN", "Staff verification isn't available. A moderator can assign your title.");
  const parsed = StaffVerificationSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Pick a title and enter your staff email.");
  const { badgeId, email } = parsed.data;

  if (!isStaffEmail(email, domains)) {
    return fail("INVALID", `Use your university staff email (${domains.map((d) => `@${d}`).join(", ")}).`);
  }
  const [badge, user] = await Promise.all([
    activeStaffTitle(prisma, badgeId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { username: true, email: true, emailVerified: true, universityEmail: true, universityEmailVerifiedAt: true },
    }),
  ]);
  if (!user) return fail("NOT_FOUND", "Account not found.");
  if (!badge) return fail("NOT_FOUND", "That title isn't available. Pick another.");
  const problem = await emailProblem(prisma, userId, email);
  if (problem) return fail("CONFLICT", problem);

  // Already proven: the verified contact address, or the membership
  // address proven at sign-up (#274). Then only the title is picked.
  const proven =
    (user.emailVerified && user.email?.toLowerCase() === email) ||
    (user.universityEmailVerifiedAt && user.universityEmail?.toLowerCase() === email);
  if (proven) {
    return guard("requestStaffVerification", "Couldn't verify your title. Please try again.", async () => {
      const result = await grant(userId, badge, email);
      return result.ok ? ok(result.message, { granted: true }) : result;
    });
  }

  const { success: allowed } = await checkRateLimit(emailRateLimit, `staff-verify:${userId}`);
  if (!allowed) return fail("RATE_LIMITED", "We just sent a link. Please wait a few minutes before trying again.");

  return guard("requestStaffVerification", "Couldn't send the confirmation email. Please try again.", async () => {
    const token = newEmailToken();
    await deleteExpiredTokens();
    await prisma.$transaction([
      // Only the latest request counts.
      prisma.verificationToken.deleteMany({ where: pendingStaffVerification(userId) }),
      prisma.verificationToken.create({
        data: {
          identifier: staffVerifyIdentifier(userId, badge.id, email),
          token: hashEmailToken(token),
          expires: new Date(Date.now() + BADGE_LIMITS.staffVerifyTtlMs),
        },
      }),
    ]);
    await sendStaffVerificationEmail(email, token, badge.name, BADGE_LIMITS.staffVerifyTtlMs / 3_600_000, user.username);
    return ok(`We sent a confirmation link to ${email}.`, { granted: false });
  });
}

export async function cancelStaffVerification(userId: string): Promise<ServiceResult> {
  return guard("cancelStaffVerification", "Couldn't cancel the request.", async () => {
    await prisma.verificationToken.deleteMany({ where: pendingStaffVerification(userId) });
    return ok("Request cancelled.");
  });
}

const BAD_STAFF_LINK = "This link is invalid or was already used.";
const TITLE_RETIRED = "That title was retired. Request verification again and pick another.";

/** What a staff link is for, while it is good. Changes nothing, not even for an expired link. */
async function findStaffLink(token: string | undefined) {
  if (!token) return fail("INVALID", EMAIL_LINK_TEXT.missingToken);
  const hash = hashEmailToken(token);
  const row = await prisma.verificationToken.findUnique({ where: { token: hash } });
  const target = row ? parseStaffVerifyIdentifier(row.identifier) : null;
  if (!row || !target) return fail("NOT_FOUND", BAD_STAFF_LINK);
  if (row.expires.getTime() < Date.now()) {
    return fail("INVALID", "This link has expired. Request a new one from your settings.");
  }
  return ok("", { hash, ...target });
}

/** For the confirm step (#393): the account, title and address of a staff link. Mail scanners open links, so it spends nothing. */
export async function checkStaffVerification(
  token: string | undefined,
  viewerId: string | null
): Promise<ServiceResult<EmailLinkDetails>> {
  const link = await findStaffLink(token);
  if (!link.ok) return link;
  const { userId, badgeId, email } = link.data;
  const [user, badge] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { username: true } }),
    activeStaffTitle(prisma, badgeId),
  ]);
  if (!user) return fail("NOT_FOUND", BAD_STAFF_LINK);
  if (!badge) return fail("NOT_FOUND", TITLE_RETIRED);
  return ok("", { kind: "staff", username: user.username, email, title: badge.name, yours: userId === viewerId });
}

/** "I didn't ask for this" (#393): ends the request. Works signed out, since whoever got the email may have no account. */
export async function refuseStaffVerification(token: string | undefined): Promise<ServiceResult> {
  const link = await findStaffLink(token);
  if (!link.ok) return link;
  return guard("refuseStaffVerification", "Couldn't cancel the request. Please try again.", async () => {
    const { count } = await prisma.verificationToken.deleteMany({ where: { token: link.data.hash } });
    return count === 1 ? ok(EMAIL_LINK_TEXT.refused) : fail("NOT_FOUND", BAD_STAFF_LINK);
  });
}

/**
 * Confirms a staff link. `userId` is the signed-in account and must be the
 * one that asked: holding the link isn't enough (#393). Another account is
 * refused without using the link up.
 */
export async function confirmStaffVerification(
  userId: string,
  token: string | undefined
): Promise<ServiceResult<{ title: string }>> {
  const link = await findStaffLink(token);
  if (!link.ok) return link;
  const { hash, ...target } = link.data;
  if (target.userId !== userId) return fail("FORBIDDEN", WRONG_LINK_ACCOUNT);

  return guard("confirmStaffVerification", "Couldn't verify your title. Please try again.", async () => {
    // The link is used up whatever happens next. Deleting the row claims it:
    // a link cancelled in the meantime (#395) grants nothing.
    const { count } = await prisma.verificationToken.deleteMany({ where: { token: hash } });
    if (count !== 1) return fail("NOT_FOUND", BAD_STAFF_LINK);
    // The domain list may have changed since the link was sent.
    if (!isStaffEmail(target.email, staffEmailDomains())) {
      return fail("INVALID", "This address is no longer on a university staff domain.");
    }
    const badge = await activeStaffTitle(prisma, target.badgeId);
    if (!badge) return fail("NOT_FOUND", TITLE_RETIRED);
    const result = await grant(target.userId, badge, target.email);
    return result.ok ? ok(result.message, { title: badge.name }) : result;
  });
}

const ChangeTitleSchema = z.object({ badgeId: z.uuid({ message: "Pick your title." }) });

/** A verified staff member switches to another active staff title, without verifying again. */
export async function changeStaffTitle(userId: string, input: unknown): Promise<ServiceResult> {
  const parsed = ChangeTitleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Pick your title.");

  return guard("changeStaffTitle", "Couldn't change your title. Please try again.", () =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      const current = await tx.userBadge.findFirst({
        where: { userId, badge: { category: BadgeCategory.UNIVERSITY_STAFF } },
        select: { id: true, badgeId: true, source: true, badge: { select: { name: true } } },
      });
      if (!current) return fail("FORBIDDEN", "Verify your staff email first.");
      // A title a moderator assigned is theirs to change.
      if (current.source !== BadgeSource.SELF_VERIFIED) {
        return fail("FORBIDDEN", "A moderator gave you this title. Ask a moderator to change it.");
      }
      if (current.badgeId === parsed.data.badgeId) return ok("That's already your title.");
      const badge = await activeStaffTitle(tx, parsed.data.badgeId);
      if (!badge) return fail("NOT_FOUND", "That title isn't available. Pick another.");
      await tx.userBadge.update({ where: { id: current.id }, data: { badgeId: badge.id } });
      await logBadgeAction(tx, userId, ModActionType.UPDATE_BADGE, badge, {
        targetUserId: userId,
        details: { change: "title", selfService: true, replaced: current.badge.name },
      });
      return ok(`Your title is now ${badge.name}.`);
    })
  );
}

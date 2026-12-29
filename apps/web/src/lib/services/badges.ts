import { BadgeCategory, BadgeSource, ModActionType, NotificationType, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { isGlobalModerator } from "@/lib/services/moderation";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { listedUserWhere } from "@/lib/queries/account-visibility";
import { escapeLike } from "@/lib/search/query";
import { badgeDisplaySelect } from "@/lib/queries/badges";
import {
  AssignBadgeSchema,
  CreateBadgeSchema,
  GLOBAL_MODERATOR_BADGE,
  RevokeBadgeSchema,
  UpdateBadgeSchema,
  profileBadges,
  toBadgeDisplay,
  type BadgeDisplay,
} from "@aresocial/shared/badges";
import { toPlainLetters } from "@aresocial/shared/format";

/*
 * User badges (#138). Display only: nothing here changes what anyone can
 * do. Every write checks on the server that the caller is a global
 * moderator, and is logged in ModLog with communityId null.
 */

const FORBIDDEN = () => fail("FORBIDDEN", "Only global moderators can manage badges.");
type Tx = Prisma.TransactionClient;

/**
 * Every badge a profile shows: the staff title, the derived global
 * moderator badge and any team roles, in that order and then by sortOrder.
 */
export async function getProfileBadges(userId: string): Promise<BadgeDisplay[]> {
  const [held, globalMod] = await Promise.all([
    prisma.userBadge.findMany({ where: { userId }, select: { badge: { select: badgeDisplaySelect } } }),
    prisma.globalModerator.findUnique({ where: { userId }, select: { userId: true } }),
  ]);
  const badges = held.map((h) => ({ ...toBadgeDisplay(h.badge), sortOrder: h.badge.sortOrder }));
  return profileBadges([...badges, ...(globalMod ? [{ ...GLOBAL_MODERATOR_BADGE, sortOrder: 0 }] : [])]).map(
    (b): BadgeDisplay => ({ id: b.id, name: b.name, description: b.description, icon: b.icon, color: b.color, category: b.category })
  );
}

// ─── Managing badges ─────────────────────────────────────────────────────────

export type ManagedBadge = BadgeDisplay & {
  id: string;
  slug: string;
  sortOrder: number;
  isSystem: boolean;
  active: boolean;
  holders: number;
  /** Only badges that aren't system badges and that nobody holds. */
  canDelete: boolean;
};

/** Every badge with its holder count, for /moderation/badges. */
export async function listBadges(userId: string): Promise<ServiceResult<ManagedBadge[]>> {
  if (!(await isGlobalModerator(userId))) return FORBIDDEN();
  const rows = await prisma.badge.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: { ...badgeDisplaySelect, slug: true, isSystem: true, active: true, _count: { select: { holders: true } } },
  });
  return ok(
    "Badges loaded.",
    rows.map(({ _count, ...b }) => ({
      ...toBadgeDisplay(b),
      id: b.id,
      slug: b.slug,
      sortOrder: b.sortOrder,
      isSystem: b.isSystem,
      active: b.active,
      holders: _count.holders,
      canDelete: !b.isSystem && _count.holders === 0,
    }))
  );
}

/** Active badges a moderator can assign, or a staff member can choose. */
export async function listActiveBadges(category?: BadgeCategory): Promise<BadgeDisplay[]> {
  const rows = await prisma.badge.findMany({
    where: { active: true, ...(category && { category }) },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: badgeDisplaySelect,
  });
  return rows.map(toBadgeDisplay);
}

function slugOf(name: string): string {
  return (
    toPlainLetters(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "badge"
  );
}

async function uniqueSlug(tx: Tx, name: string): Promise<string> {
  const base = slugOf(name);
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await tx.badge.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
}

export function logBadgeAction(
  tx: Tx,
  moderatorId: string,
  action: ModActionType,
  badge: { id: string; name: string },
  extra: { targetUserId?: string; details?: Record<string, unknown> } = {}
) {
  return tx.modLog.create({
    data: {
      communityId: null,
      moderatorId,
      action,
      targetUserId: extra.targetUserId ?? null,
      details: { badgeId: badge.id, badgeName: badge.name, ...extra.details } as Prisma.InputJsonValue,
    },
  });
}

export async function createBadge(userId: string, input: unknown): Promise<ServiceResult<{ badgeId: string }>> {
  if (!(await isGlobalModerator(userId))) return FORBIDDEN();
  const parsed = CreateBadgeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "The badge is not valid.");
  return guard("createBadge", "The badge could not be created.", () =>
    prisma.$transaction(async (tx) => {
      const badge = await tx.badge.create({
        data: { ...parsed.data, slug: await uniqueSlug(tx, parsed.data.name) },
        select: { id: true, name: true },
      });
      await logBadgeAction(tx, userId, ModActionType.CREATE_BADGE, badge, { details: { category: parsed.data.category } });
      return ok("Badge created.", { badgeId: badge.id });
    })
  );
}

/** Edits name, description, icon, colour and order. The category never changes. */
export async function updateBadge(userId: string, input: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(userId))) return FORBIDDEN();
  const parsed = UpdateBadgeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "The badge is not valid.");
  const { badgeId, ...data } = parsed.data;
  return guard("updateBadge", "The badge could not be saved.", () =>
    prisma.$transaction(async (tx) => {
      const before = await tx.badge.findUnique({ where: { id: badgeId }, select: { id: true, name: true } });
      if (!before) return fail("NOT_FOUND", "Badge not found.");
      const badge = await tx.badge.update({ where: { id: badgeId }, data, select: { id: true, name: true } });
      await logBadgeAction(tx, userId, ModActionType.UPDATE_BADGE, badge, { details: { change: "edit", previousName: before.name } });
      return ok("Badge saved.");
    })
  );
}

/** Retires or reactivates a badge. Holders keep a retired badge; nobody new can get it. */
export async function setBadgeActive(userId: string, badgeId: unknown, active: boolean): Promise<ServiceResult> {
  if (!(await isGlobalModerator(userId))) return FORBIDDEN();
  if (typeof badgeId !== "string" || typeof active !== "boolean") return fail("INVALID", "That badge isn't valid.");
  return guard("setBadgeActive", "The badge could not be changed.", () =>
    prisma.$transaction(async (tx) => {
      const badge = await tx.badge.findUnique({ where: { id: badgeId }, select: { id: true, name: true, active: true } });
      if (!badge) return fail("NOT_FOUND", "Badge not found.");
      if (badge.active === active) return ok(active ? "Badge is active." : "Badge is retired.");
      await tx.badge.update({ where: { id: badgeId }, data: { active } });
      await logBadgeAction(tx, userId, ModActionType.UPDATE_BADGE, badge, { details: { change: active ? "reactivate" : "retire" } });
      return ok(active ? "Badge reactivated." : "Badge retired. Current holders keep it.");
    })
  );
}

/** Deletes a badge that isn't a system badge and that nobody holds. Otherwise only retiring is offered. */
export async function deleteBadge(userId: string, badgeId: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(userId))) return FORBIDDEN();
  if (typeof badgeId !== "string") return fail("INVALID", "That badge isn't valid.");
  return guard("deleteBadge", "The badge could not be deleted.", async () => {
    try {
      return await prisma.$transaction(async (tx) => {
        const badge = await tx.badge.findUnique({
          where: { id: badgeId },
          select: { id: true, name: true, isSystem: true, _count: { select: { holders: true } } },
        });
        if (!badge) return fail("NOT_FOUND", "Badge not found.");
        if (badge.isSystem) return fail("CONFLICT", "System badges can't be deleted. Retire it instead.");
        if (badge._count.holders > 0) return fail("CONFLICT", "Someone holds this badge. Retire it instead.");
        // The holder relation is ON DELETE RESTRICT, so an assignment made meanwhile stops this.
        await tx.badge.delete({ where: { id: badgeId } });
        await logBadgeAction(tx, userId, ModActionType.DELETE_BADGE, badge);
        return ok("Badge deleted.");
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2003" || error.code === "P2014")) {
        return fail("CONFLICT", "Someone holds this badge. Retire it instead.");
      }
      throw error;
    }
  });
}

// ─── Assigning and revoking ──────────────────────────────────────────────────

/**
 * Gives a user an active badge. A `UNIVERSITY_STAFF` badge replaces the
 * user's current title, never adds a second; a self-verified staff email
 * stays with the title.
 */
export async function assignBadge(moderatorId: string, input: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(moderatorId))) return FORBIDDEN();
  const parsed = AssignBadgeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "That assignment isn't valid.");
  const { badgeId, userId } = parsed.data;

  return guard("assignBadge", "The badge could not be assigned.", () =>
    prisma.$transaction(async (tx) => {
      const [badge, user] = await Promise.all([
        tx.badge.findUnique({ where: { id: badgeId }, select: { id: true, name: true, active: true, category: true } }),
        tx.user.findFirst({ where: { id: userId, ...listedUserWhere }, select: { id: true } }),
      ]);
      if (!badge) return fail("NOT_FOUND", "Badge not found.");
      if (!badge.active) return fail("CONFLICT", "That badge is retired and can't be assigned.");
      if (!user) return fail("NOT_FOUND", "User not found.");
      // One title per user: serialise assignments for this user.
      await tx.$executeRaw`SELECT 1 FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;

      const held = await tx.userBadge.findUnique({ where: { userId_badgeId: { userId, badgeId } }, select: { id: true } });
      if (held) return ok("They already have this badge.");

      if (badge.category === BadgeCategory.UNIVERSITY_STAFF) {
        const current = await tx.userBadge.findFirst({
          where: { userId, badge: { category: BadgeCategory.UNIVERSITY_STAFF } },
          select: { id: true, badge: { select: { name: true } } },
        });
        if (current) {
          await tx.userBadge.update({
            where: { id: current.id },
            data: { badgeId, source: BadgeSource.MANUAL, grantedById: moderatorId, grantedAt: new Date() },
          });
          await logBadgeAction(tx, moderatorId, ModActionType.ASSIGN_BADGE, badge, {
            targetUserId: userId,
            details: { replaced: current.badge.name },
          });
          return ok(`Title changed to ${badge.name}.`);
        }
      }

      await tx.userBadge.create({ data: { userId, badgeId, source: BadgeSource.MANUAL, grantedById: moderatorId } });
      await logBadgeAction(tx, moderatorId, ModActionType.ASSIGN_BADGE, badge, { targetUserId: userId });
      return ok("Badge assigned.");
    })
  );
}

/**
 * Takes a badge away, with a required reason the user is told. A staff
 * email used to self-verify can't be used to verify again: a moderator has
 * to re-assign that person.
 */
export async function revokeBadge(moderatorId: string, input: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(moderatorId))) return FORBIDDEN();
  const parsed = RevokeBadgeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "That revoke isn't valid.");
  const { badgeId, userId, reason } = parsed.data;

  const result = await guard("revokeBadge", "The badge could not be removed.", () =>
    prisma.$transaction(async (tx) => {
      const held = await tx.userBadge.findUnique({
        where: { userId_badgeId: { userId, badgeId } },
        select: { id: true, verifiedEmail: true, badge: { select: { id: true, name: true } } },
      });
      if (!held) return fail("NOT_FOUND", "They don't have this badge.");
      await tx.userBadge.delete({ where: { id: held.id } });
      if (held.verifiedEmail) {
        await tx.revokedStaffEmail.upsert({
          where: { email: held.verifiedEmail },
          create: { email: held.verifiedEmail, revokedById: moderatorId },
          update: { revokedAt: new Date(), revokedById: moderatorId },
        });
      }
      await tx.notification.create({
        data: { userId, actorId: null, type: NotificationType.BADGE_REVOKED, badgeId, note: reason },
      });
      await logBadgeAction(tx, moderatorId, ModActionType.REVOKE_BADGE, held.badge, { targetUserId: userId, details: { reason } });
      return ok("Badge removed.");
    })
  );
  if (result.ok) await signalUnread([userId]);
  return result;
}

/** A user's badges with how they got them, for a global moderator on their profile. */
export type HeldBadge = BadgeDisplay & { id: string; source: BadgeSource; grantedAt: Date; verifiedEmail: string | null };

export async function getHeldBadges(moderatorId: string, userId: string): Promise<ServiceResult<HeldBadge[]>> {
  if (!(await isGlobalModerator(moderatorId))) return FORBIDDEN();
  const rows = await prisma.userBadge.findMany({
    where: { userId },
    orderBy: [{ badge: { category: "asc" } }, { badge: { sortOrder: "asc" } }],
    select: { source: true, grantedAt: true, verifiedEmail: true, badge: { select: badgeDisplaySelect } },
  });
  return ok(
    "Badges loaded.",
    rows.map((r) => ({ ...toBadgeDisplay(r.badge), id: r.badge.id, source: r.source, grantedAt: r.grantedAt, verifiedEmail: r.verifiedEmail }))
  );
}

/** Users to assign a badge to, by username prefix, for the Badges section. */
export async function findUsersForBadges(moderatorId: string, query: unknown) {
  if (!(await isGlobalModerator(moderatorId))) return FORBIDDEN();
  const q = typeof query === "string" ? query.trim().replace(/^u\//i, "").replace(/^@/, "") : "";
  if (q.length < 2) return ok("Type at least two characters.", []);
  const users = await prisma.user.findMany({
    // A prefix match is a LIKE, even on citext, and Prisma makes it case-sensitive without the mode.
    // eslint-disable-next-line no-restricted-syntax -- escaped prefix
    where: { username: { startsWith: escapeLike(q), mode: "insensitive" }, ...listedUserWhere },
    orderBy: { username: "asc" },
    take: 8,
    select: { id: true, username: true, name: true, image: true },
  });
  return ok("Users found.", users);
}

import { recordOrigin } from "@/lib/services/content-origin";
import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { staffBadgeOf, staffBadgeSelect } from "@/lib/queries/badges";
import { CommunityStatus, InviteStatus, NotificationType } from "@/generated/prisma/client";
import { RuleOrderBodySchema } from "@aresocial/shared/validations/api";
import { AddRuleSchema, CreateCommunitySchema, InviteUserSchema, RULE_LIMITS } from "@aresocial/shared/validations/community";
import { getModerationContext } from "@/lib/moderation/permissions";
import { NO_USER } from "@/lib/queries/post-card";
import type { Prisma } from "@/generated/prisma/client";
import type { CommunityListItem, Page } from "@aresocial/shared/api";
import { COMMUNITY_DIRECTORY_SORTS, type CommunityDirectorySort } from "@aresocial/shared/validations/api";
import { decodeCursor, encodeCursor, type DecodedCursor } from "@/lib/pagination";
import { fail, guard, invalid, isUniqueViolation, ok, unexpected, type ServiceFail, type ServiceResult } from "@/lib/services/result";
import { isBlockedBetween } from "@/lib/services/blocks";
import { banProblem, closedFail, isBannedFrom, isClosed, joinProblem, lockMembership } from "@/lib/services/community-access";
import { currentInviteStatus, inviteExpiryCutoff } from "@/lib/services/invite-expiry";
import { isLeaving, lockOwnership } from "@/lib/services/community-handover";
import { displayOrder, isFullOrder, lockCommunityLists } from "@/lib/services/community-lists";
import { listedUserWhere } from "@/lib/queries/account-visibility";
import { liveCommunityWhere, realCommunity } from "@/lib/queries/community-visibility";

// ─── Reads ────────────────────────────────────────────────────────────────────

/**
 * Communities the user belongs to, most recently joined first. `postable`
 * leaves out closed ones (#196): the composer's picker and the API's
 * `/me/communities` only offer places a post can go.
 */
export async function getUserCommunities(userId: string, limit?: number, { postable = false }: { postable?: boolean } = {}) {
  const memberships = await prisma.communityMember.findMany({
    where: { userId, community: postable ? { ...realCommunity, status: CommunityStatus.ACTIVE } : realCommunity },
    select: { community: { select: { id: true, name: true } } },
    orderBy: { joinedAt: "desc" },
    take: limit,
  });
  return memberships.map((m) => m.community);
}

/** Communities per directory page (#207). */
export const DIRECTORY_PAGE_SIZE = 60;

export { COMMUNITY_DIRECTORY_SORTS, type CommunityDirectorySort };

export const directorySelect = {
  id: true,
  name: true,
  description: true,
  isNsfw: true,
  ownerId: true,
  memberCount: true,
  postCount: true,
  status: true,
  createdAt: true,
} satisfies Prisma.CommunitySelect;

type DirectoryRow = Prisma.CommunityGetPayload<{ select: typeof directorySelect }>;

export function toListItem(c: DirectoryRow, viewerId: string | null, joined: Set<string>): CommunityListItem {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    isNsfw: c.isNsfw,
    memberCount: c.memberCount,
    postCount: c.postCount,
    isClosed: isClosed(c.status),
    createdAt: c.createdAt.toISOString(),
    isMember: joined.has(c.id),
    isOwner: viewerId !== null && c.ownerId === viewerId,
  };
}

const DIRECTORY_ORDER = {
  new: [{ createdAt: "desc" }, { id: "desc" }],
  popular: [{ memberCount: "desc" }, { id: "desc" }],
} satisfies Record<CommunityDirectorySort, Prisma.CommunityOrderByWithRelationInput[]>;

function afterDirectoryCursor(
  sort: CommunityDirectorySort,
  { value, id }: DecodedCursor<"date" | "count">
): Prisma.CommunityWhereInput {
  const field = sort === "new" ? "createdAt" : "memberCount";
  return { OR: [{ [field]: { lt: value } }, { [field]: value, id: { lt: id } }] };
}

/**
 * One page of the directory (#207), newest or most members first, with the
 * viewer's membership. Counts come from columns kept by triggers, so a page
 * costs one indexed query however big the communities are.
 */
export async function listCommunitiesPage(
  viewerId: string | null,
  sort: CommunityDirectorySort = "new",
  rawCursor?: string | null
): Promise<ServiceResult<Page<CommunityListItem>>> {
  const scope = `communities:${sort}`;
  const cursor = decodeCursor(rawCursor, scope, sort === "new" ? "date" : "count");
  if (cursor === "invalid") return fail("INVALID", "That page link is not valid. Reload and try again.");
  const after = cursor ? afterDirectoryCursor(sort, cursor) : {};

  const rows = await prisma.community.findMany({
    where: { AND: [realCommunity, after] },
    select: directorySelect,
    orderBy: DIRECTORY_ORDER[sort],
    take: DIRECTORY_PAGE_SIZE + 1,
  });
  const page = rows.slice(0, DIRECTORY_PAGE_SIZE);
  const joined = new Set(viewerId ? await getJoinedAmong(viewerId, page.map((c) => c.id)) : []);
  const last = page.at(-1);
  const nextCursor =
    rows.length > DIRECTORY_PAGE_SIZE && last
      ? encodeCursor({ scope, value: sort === "new" ? last.createdAt.toISOString() : last.memberCount, id: last.id })
      : null;
  return ok("", { items: page.map((c) => toListItem(c, viewerId, joined)), nextCursor });
}

/** The name, as stored, of the community people can open under `name`; `null` if there is none. */
export async function findCommunityName(name: string): Promise<string | null> {
  const community = await prisma.community.findUnique({ where: { name, ...realCommunity }, select: { name: true } });
  return community?.name ?? null;
}

/** Every community the viewer joined, shaped like directory rows: the directory's Joined tab. */
export async function listJoinedCommunities(viewerId: string): Promise<CommunityListItem[]> {
  const memberships = await prisma.communityMember.findMany({
    where: { userId: viewerId, community: realCommunity },
    orderBy: { joinedAt: "desc" },
    select: { community: { select: directorySelect } },
  });
  const joined = new Set(memberships.map((m) => m.community.id));
  return memberships.map((m) => toListItem(m.community, viewerId, joined));
}

export async function getCommunityIdByName(name: string) {
  return prisma.community.findUnique({ where: { name, ...liveCommunityWhere }, select: { id: true, name: true } });
}

export async function isMember(userId: string, communityId: string): Promise<boolean> {
  const membership = await prisma.communityMember.findUnique({
    where: { userId_communityId: { userId, communityId } },
    select: { userId: true },
  });
  return membership !== null;
}

/** Of `communityIds`, the ones the user has joined. */
export async function getJoinedAmong(userId: string, communityIds: string[]): Promise<string[]> {
  if (communityIds.length === 0) return [];
  const rows = await prisma.communityMember.findMany({
    where: { userId, communityId: { in: communityIds } },
    select: { communityId: true },
  });
  return rows.map((r) => r.communityId);
}

export async function getCommunityRules(communityId: string) {
  return prisma.communityRule.findMany({
    where: { communityId },
    orderBy: displayOrder,
    select: { id: true, title: true, description: true, displayOrder: true },
  });
}

/**
 * What a community's page title and link preview show (#143); `null` if it
 * doesn't exist. Public facts only, so it needs no viewer. The name comes
 * back as stored, whatever the case of the URL.
 */
export async function getCommunityMeta(name: string) {
  const community = await prisma.community.findUnique({
    where: { name, ...liveCommunityWhere },
    select: { name: true, description: true, memberCount: true },
  });
  return community && { name: community.name, description: community.description, memberCount: community.memberCount };
}

/** A community's id from its name; `null` if there is none. */
export async function getCommunityId(name: string): Promise<string | null> {
  const community = await prisma.community.findUnique({ where: { name, ...liveCommunityWhere }, select: { id: true } });
  return community?.id ?? null;
}

/** Header, rules, moderators and the viewer's role for a community page; `null` if it doesn't exist. */
export async function getCommunityOverview(name: string, viewerId: string | null) {
  const community = await prisma.community.findUnique({
    where: { name, ...liveCommunityWhere },
    include: {
      rules: { orderBy: displayOrder },
      flairs: { where: { active: true }, select: { id: true, name: true, colorHex: true }, orderBy: displayOrder },
    },
  });
  if (!community) return null;

  const [member, banned, modCtx, moderators] = await Promise.all([
    viewerId ? isMember(viewerId, community.id) : Promise.resolve(false),
    viewerId ? isBannedFrom(viewerId, community.id) : Promise.resolve(false),
    viewerId ? getModerationContext(viewerId, community.id) : Promise.resolve(null),
    prisma.communityModerator.findMany({
      // Moderators waiting for deletion (#144) aren't listed.
      where: { communityId: community.id, user: listedUserWhere },
      include: { user: { select: { id: true, username: true, name: true, image: true, ...staffBadgeSelect } } },
    }),
  ]);

  return {
    community: {
      id: community.id,
      name: community.name,
      description: community.description,
      isNsfw: community.isNsfw,
      ownerId: community.ownerId,
      memberCount: community.memberCount,
      isClosed: isClosed(community.status),
      rules: community.rules.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        displayOrder: r.displayOrder,
      })),
      createdAt: community.createdAt.toISOString(),
      flairs: community.flairs,
      // Every flair retired: nobody could post, so it isn't required (see getComposerFlairs).
      flairRequired: community.flairRequired && community.flairs.length > 0,
    },
    moderators: moderators.map((m) => ({
      userId: m.userId,
      handle: m.user.username || m.user.name || "moderator",
      username: m.user.username,
      image: m.user.image,
      badge: staffBadgeOf(m.user),
    })),
    viewer: {
      isMember: member,
      isBanned: banned,
      canManageSettings: modCtx?.canManageSettings ?? false,
      canManagePosts: modCtx?.canManagePosts ?? false,
      canRestrictUsers: modCtx?.canRestrictUsers ?? false,
      hasModerationAccess: modCtx?.hasAnyAccess ?? false,
      isGlobalModerator: modCtx?.isGlobalModerator ?? false,
    },
  };
}

/** Sidebar details shown next to a post, plus whether the viewer has joined or is banned. */
export async function getCommunitySummary(name: string, viewerId: string | null) {
  const community = await prisma.community.findUnique({
    where: { name, ...liveCommunityWhere },
    select: {
      members: { where: { userId: viewerId ?? NO_USER }, select: { userId: true } },
      id: true,
      name: true,
      description: true,
      createdAt: true,
      ownerId: true,
      memberCount: true,
      rules: {
        orderBy: displayOrder,
        select: { id: true, title: true, description: true },
      },
    },
  });
  if (!community) return null;
  return {
    community: {
      id: community.id,
      name: community.name,
      description: community.description,
      createdAt: community.createdAt.toISOString(),
      memberCount: community.memberCount,
      rules: community.rules,
    },
    viewerIsMember: community.members.length > 0,
    viewerIsBanned: viewerId ? await isBannedFrom(viewerId, community.id) : false,
    // The owner can't leave (see leaveCommunity), so they get no Leave button.
    viewerIsOwner: !!viewerId && community.ownerId === viewerId,
  };
}

/** Rules editor data, if the user may manage the community's settings. */
export async function getRulesSettings(
  userId: string,
  name: string
): Promise<ServiceResult<{ community: { id: string; name: string }; rules: Awaited<ReturnType<typeof getCommunityRules>> }>> {
  const community = await getCommunityIdByName(name);
  if (!community) return fail("NOT_FOUND", "Community not found.");
  if (!(await canEditRules(userId, community.id))) {
    return fail("FORBIDDEN", "Unauthorized: you do not have permission to manage rules.");
  }
  return ok("", { community, rules: await getCommunityRules(community.id) });
}

/**
 * Same rule as every other settings action (see `deleteRule`): the owner,
 * a global moderator, or a moderator with `canManageSettings`.
 */
async function canEditRules(userId: string, communityId: string) {
  return (await getModerationContext(userId, communityId)).canManageSettings;
}

// ─── Writes ───────────────────────────────────────────────────────────────────

export async function createCommunity(
  userId: string,
  input: { name: unknown; description: unknown; isNsfw: unknown }
): Promise<ServiceResult<{ name: string }>> {
  const validated = CreateCommunitySchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Community could not be created.");
  const { name, description, isNsfw } = validated.data;

  try {
    const refused = await prisma.$transaction(async (tx) => {
      // A request still running when they asked to delete their account (#409).
      await lockOwnership(tx);
      if (await isLeaving(userId, tx)) return fail("FORBIDDEN", "Your account is being deleted.");
      const community = await tx.community.create({
        data: { name, description, isNsfw, ownerId: userId },
        select: { id: true },
      });
      await tx.communityMember.create({ data: { userId, communityId: community.id } });
      await recordOrigin(tx, "COMMUNITY_CREATE", community.id, userId);
      await tx.communityModerator.create({
        data: {
          userId,
          communityId: community.id,
          canManageSettings: true,
          canManagePosts: true,
          canRestrictUsers: true,
        },
      });
      return null;
    });
    if (refused) return refused;
    // The web form uses the name to navigate to the new community.
    return ok(name, { name });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("CONFLICT", "This community name is already taken.");
    return unexpected("createCommunity", "Something went wrong while creating the community.", error);
  }
}

export async function joinCommunity(userId: string, communityId: string): Promise<ServiceResult> {
  try {
    const { problem, settled } = await prisma.$transaction(async (tx) => {
      await lockMembership(tx, userId, communityId);
      const denied = await joinProblem(userId, communityId, tx);
      if (denied) return { problem: denied };
      if (await tx.communityMember.findUnique({ where: { userId_communityId: { userId, communityId } }, select: { userId: true } })) {
        return { problem: fail("CONFLICT", "You are already a member of this community.") };
      }
      return { settled: await addMember(tx, userId, communityId) };
    });
    if (problem) return problem;
    if (settled) await signalUnread([userId]);
    return ok("You have joined the community.");
  } catch (error) {
    return unexpected("joinCommunity", "Something went wrong while joining the community.", error);
  }
}

export async function leaveCommunity(userId: string, communityId: string): Promise<ServiceResult> {
  const community = await prisma.community.findUnique({
    where: { id: communityId, ...liveCommunityWhere },
    select: { ownerId: true },
  });
  if (!community) return fail("NOT_FOUND", "Community not found.");
  if (community.ownerId === userId) {
    return fail("CONFLICT", "You cannot leave a community you own. Transfer ownership or delete it first.");
  }

  return guard("leaveCommunity", "Something went wrong while leaving the community.", async () => {
    await prisma.communityMember.delete({
      where: { userId_communityId: { userId, communityId } },
    });
    return ok("You have left the community.");
  });
}

/**
 * Joins or leaves, for the API (#163). Sets rather than toggles, so a retry
 * is safe: joining twice or leaving when not a member just answers the
 * current state. Same rule as `leaveCommunity`: the owner can't leave.
 */
export async function setMembership(
  userId: string,
  communityId: string,
  member: boolean
): Promise<ServiceResult<{ isMember: boolean; memberCount: number }>> {
  const community = await prisma.community.findUnique({
    where: { id: communityId, ...liveCommunityWhere },
    select: { ownerId: true, isUserProfile: true },
  });
  if (!community || community.isUserProfile) return fail("NOT_FOUND", "This community doesn't exist.");
  if (!member && community.ownerId === userId) {
    return fail("CONFLICT", "You cannot leave a community you own. Transfer ownership or delete it first.");
  }
  return guard("setMembership", "Something went wrong. Please try again.", async () => {
    if (member) {
      const { problem, settled } = await prisma.$transaction(async (tx) => {
        await lockMembership(tx, userId, communityId);
        // Already a member: answer the current state, so a retry stays safe.
        const key = { userId_communityId: { userId, communityId } };
        if (await tx.communityMember.findUnique({ where: key, select: { userId: true } })) return {};
        // Same checks as joining on the web and accepting an invite (#212).
        const denied = await joinProblem(userId, communityId, tx);
        return denied ? { problem: denied } : { settled: await addMember(tx, userId, communityId) };
      });
      if (problem) return problem;
      if (settled) await signalUnread([userId]);
    } else {
      await prisma.communityMember.deleteMany({ where: { userId, communityId } });
    }
    const { memberCount } = await prisma.community.findUniqueOrThrow({ where: { id: communityId }, select: { memberCount: true } });
    return ok(member ? "You have joined the community." : "You have left the community.", { isMember: member, memberCount });
  });
}

export async function addRule(
  userId: string,
  input: { communityId: unknown; communityName: unknown; title: unknown; description: unknown }
): Promise<ServiceResult<{ communityName: string }>> {
  const validated = AddRuleSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Rule could not be added.");
  const { communityId, communityName, title, description } = validated.data;

  if (!(await canEditRules(userId, communityId))) {
    return fail("FORBIDDEN", "Unauthorized: you do not have permission to manage rules.");
  }

  return guard("addRule", "Something went wrong while adding the rule.", async () => {
    const added = await prisma.$transaction(async (tx) => {
      await lockCommunityLists(tx, communityId);
      const { _count, _max } = await tx.communityRule.aggregate({ where: { communityId }, _count: true, _max: { displayOrder: true } });
      if (_count >= RULE_LIMITS.perCommunityMax) return false;
      await tx.communityRule.create({ data: { communityId, title, description, displayOrder: (_max.displayOrder ?? -1) + 1 } });
      return true;
    });
    if (!added) {
      return fail("CONFLICT", `A community can have up to ${RULE_LIMITS.perCommunityMax} rules. Delete one you no longer need first.`);
    }
    return ok("Rule added.", { communityName });
  });
}

/** Puts the rules in the order given, first rule first. Refuses a list that isn't exactly the current rules (#381). */
export async function reorderRules(
  userId: string,
  communityId: string,
  orderedIds: unknown
): Promise<ServiceResult> {
  const validated = RuleOrderBodySchema.safeParse({ ids: orderedIds });
  if (!validated.success) return invalid(validated.error, "Rules could not be reordered.");

  if (!(await canEditRules(userId, communityId))) {
    return fail("FORBIDDEN", "Unauthorized: you do not have permission to manage rules.");
  }

  return guard("reorderRules", "Something went wrong while reordering rules.", async () => {
    const { ids } = validated.data;
    const saved = await prisma.$transaction(async (tx) => {
      await lockCommunityLists(tx, communityId);
      if (!isFullOrder(await tx.communityRule.findMany({ where: { communityId }, select: { id: true } }), ids)) return false;
      // updateMany: a rule deleted at this moment is skipped.
      for (const [index, id] of ids.entries()) await tx.communityRule.updateMany({ where: { id, communityId }, data: { displayOrder: index } });
      return true;
    });
    return saved ? ok("Rules reordered.") : fail("CONFLICT", "The rules have changed. Check the list and try again.");
  });
}

export async function sendInvite(
  inviterId: string,
  input: { communityId: unknown; communityName: unknown; inviteeUsername: unknown }
): Promise<ServiceResult<{ communityName: string }>> {
  const validated = InviteUserSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Invite could not be sent.");
  const { communityId, communityName, inviteeUsername } = validated.data;

  // Accounts waiting for deletion (#144) can't be invited: "not found" too.
  const invitee = await prisma.user.findFirst({
    where: { username: inviteeUsername, ...listedUserWhere },
    select: { id: true },
  });
  if (!invitee) return fail("NOT_FOUND", "User not found.");
  if (invitee.id === inviterId) return fail("INVALID", "You cannot invite yourself.");

  const [inviterIsMember, community] = await Promise.all([
    isMember(inviterId, communityId),
    prisma.community.findUnique({ where: { id: communityId, ...liveCommunityWhere }, select: { status: true, isUserProfile: true } }),
  ]);
  if (!community || community.isUserProfile) return fail("NOT_FOUND", "Community not found.");
  const banned = await banProblem(inviterId, communityId);
  if (banned) return banned;
  if (!inviterIsMember) return fail("FORBIDDEN", "You must be a member to invite others.");
  if (isClosed(community.status)) return closedFail();

  return guard("sendInvite", "Something went wrong while sending the invite.", async () => {
    try {
      const { problem, notified } = await createInvite(communityId, inviterId, invitee.id);
      if (problem) return problem;
      if (notified) await signalUnread([invitee.id]);
    } catch (error) {
      // The partial unique index lets only one pending invite through.
      if (isUniqueViolation(error)) return fail("CONFLICT", INVITE_PENDING);
      throw error;
    }
    return ok(`Invite sent to ${inviteeUsername}.`, { communityName });
  });
}

/** Days after a declined invite before the same community can invite again (#212). */
export const INVITE_COOLDOWN_DAYS = 14;

/** After this many declined or expired invites, a community's next ones to that person are silent (#459). */
export const REFUSED_INVITES_MAX = 3;

const INVITE_PENDING = "An invite is already pending for this user.";

/**
 * Checks and creates an invite under the invitee's membership lock, so it
 * can't cross with them joining or with another invite (#459). `notified` is
 * false for a silent one; the inviter isn't told.
 */
async function createInvite(communityId: string, inviterId: string, inviteeId: string): Promise<{ problem?: ServiceFail; notified?: boolean }> {
  return prisma.$transaction(async (tx) => {
    await lockMembership(tx, inviteeId, communityId);
    const key = { userId_communityId: { userId: inviteeId, communityId } };
    if (await tx.communityMember.findUnique({ where: key, select: { userId: true } })) {
      return { problem: fail("CONFLICT", "This user is already a member.") };
    }

    const pending = await tx.communityInvite.findFirst({
      where: { communityId, inviteeId, status: InviteStatus.PENDING },
      select: { id: true, inviterId: true, status: true, createdAt: true },
    });
    // A block between them hides the invite from the invitee, so it must not stop someone else's.
    const hidden = !!pending && (await isBlockedBetween(pending.inviterId, inviteeId, tx));
    if (pending && currentInviteStatus(pending) === InviteStatus.PENDING && (!hidden || pending.inviterId === inviterId)) {
      return { problem: fail("CONFLICT", INVITE_PENDING) };
    }
    // #212: no invites across a block (either way) or to someone banned here.
    // One message for both, so the inviter learns nothing about either.
    if ((await isBlockedBetween(inviterId, inviteeId, tx)) || (await isBannedFrom(inviteeId, communityId, tx))) {
      return { problem: fail("FORBIDDEN", "You can't invite this user to this community.") };
    }
    // After a "no", the same community can't ask again for a while, unless they joined since.
    const declinedRecently = await tx.communityInvite.findFirst({
      where: {
        communityId,
        inviteeId,
        status: InviteStatus.REJECTED,
        countsAsRefused: true,
        updatedAt: { gt: new Date(Date.now() - INVITE_COOLDOWN_DAYS * 86_400_000) },
      },
      select: { id: true },
    });
    if (declinedRecently) {
      return { problem: fail("CONFLICT", `This user declined an invite recently. You can invite them again after ${INVITE_COOLDOWN_DAYS} days.`) };
    }

    if (pending) {
      await tx.communityInvite.update({
        where: { id: pending.id },
        data: { status: InviteStatus.EXPIRED, ...(hidden && { countsAsRefused: false }) },
      });
    }
    const refused = await tx.communityInvite.count({
      where: { communityId, inviteeId, status: { in: [InviteStatus.REJECTED, InviteStatus.EXPIRED] }, countsAsRefused: true },
    });
    const invite = await tx.communityInvite.create({
      data: { communityId, inviterId, inviteeId, status: InviteStatus.PENDING },
      select: { id: true },
    });
    await recordOrigin(tx, "INVITE_SEND", invite.id, inviterId);
    if (refused >= REFUSED_INVITES_MAX) return { notified: false };
    await tx.notification.create({
      data: { userId: inviteeId, actorId: inviterId, type: NotificationType.COMMUNITY_INVITE, inviteId: invite.id },
    });
    return { notified: true };
  });
}

/**
 * Makes the user a member and settles their invites to the community (#459):
 * an open one is accepted and its notification read, and earlier ones no
 * longer count towards silent invites. Call it under `lockMembership`, after
 * `joinProblem`. Returns whether an invite was settled.
 */
async function addMember(tx: Prisma.TransactionClient, userId: string, communityId: string): Promise<boolean> {
  const member = { userId, communityId };
  await tx.communityMember.upsert({ where: { userId_communityId: member }, update: {}, create: member });
  const mine = { communityId, inviteeId: userId };
  const open = await tx.communityInvite.findFirst({
    where: { ...mine, status: InviteStatus.PENDING, createdAt: { gte: inviteExpiryCutoff() } },
    select: { id: true },
  });
  if (open) {
    await tx.communityInvite.update({ where: { id: open.id }, data: { status: InviteStatus.ACCEPTED } });
    await tx.notification.updateMany({ where: { userId, inviteId: open.id, isRead: false }, data: { isRead: true } });
  }
  await tx.communityInvite.updateMany({ where: { ...mine, countsAsRefused: true }, data: { countsAsRefused: false } });
  return open !== null;
}

/**
 * Accepts (joins) or declines an invite. Its notification is read with the
 * answer (#549). Under the membership lock, so only one answer counts (#459).
 */
export async function respondToInvite(
  userId: string,
  inviteId: string,
  accept: boolean
): Promise<ServiceResult> {
  const invite = await prisma.communityInvite.findUnique({
    where: { id: inviteId },
    select: { inviteeId: true, communityId: true },
  });
  if (!invite) return fail("NOT_FOUND", "Invite not found.");
  if (invite.inviteeId !== userId) return fail("FORBIDDEN", "Unauthorized.");
  const { communityId } = invite;

  return guard("respondToInvite", "Something went wrong while responding to the invite.", async () => {
    const problem = await prisma.$transaction(async (tx) => {
      await lockMembership(tx, userId, communityId);
      const current = await tx.communityInvite.findUniqueOrThrow({ where: { id: inviteId }, select: { status: true, createdAt: true } });
      const status = currentInviteStatus(current);
      if (status === InviteStatus.EXPIRED) {
        return fail("CONFLICT", "This invite has expired. You can still join from the community page.");
      }
      if (status !== InviteStatus.PENDING) return fail("CONFLICT", "This invite has already been responded to.");
      if (accept) {
        // Accepting is joining: same checks (#212), so an invite can't get around a ban or a closed community.
        const denied = await joinProblem(userId, communityId, tx);
        if (denied) return denied;
        await addMember(tx, userId, communityId);
      } else {
        await tx.communityInvite.update({ where: { id: inviteId }, data: { status: InviteStatus.REJECTED } });
        await tx.notification.updateMany({ where: { userId, inviteId, isRead: false }, data: { isRead: true } });
      }
      return null;
    });
    if (problem) return problem;
    await signalUnread([userId]);
    return ok(accept ? "You joined the community." : "Invite declined.");
  });
}

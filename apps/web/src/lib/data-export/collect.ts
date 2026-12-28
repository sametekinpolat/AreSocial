import { prisma } from "@/lib/prisma";
import { postPath } from "@/lib/utils";
import { parseVariants, type MediaVariant } from "@/lib/media/keys";
import { MEDIA_FOLDER, type ExportFileName } from "@/lib/data-export/files";
import { authorState, authorStateSelect, type AuthorStateFields } from "@/lib/queries/account-visibility";
import { messageSelect, toMessage } from "@/lib/services/messages";

/**
 * Gathers everything a data export (#157) contains for one user. Only rows
 * that belong to the user are read; other people appear by username only,
 * and never as reporters of the user or as the moderator who restricted them.
 * Other people's content is never copied: a post or comment the user voted
 * on, saved or replied to appears only as a reference (#318), and a message
 * they sent the user only as far as the inbox still shows it (#473).
 *
 * Something new that belongs to a user goes in here, or in the README's
 * "What is not included": tests/integration/user-links.ts asks for a decision.
 */

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

const postUrl = (p: { id: string; title: string; community: { name: string } }) =>
  `${APP_URL}${postPath(p.community.name, p.id, p.title)}`;

/** Id-only link that redirects to the post: the canonical URL carries a slug of the title. */
const postIdUrl = (id: string) => `${APP_URL}/posts/${id}`;

type ContentRef = { id: string; createdAt: Date; community: { name: string } };

/**
 * Someone else's post (or the post a comment is on), as metadata only (#318):
 * no title, text or media. Private communities (#315) apply their rule here.
 */
const postRefEntry = (p: ContentRef) => ({
  id: p.id,
  url: postIdUrl(p.id),
  community: p.community.name,
  createdAt: p.createdAt,
});

/** Someone the user dealt with; `null` while their account waits for deletion (#144), as the site shows it. */
const personSelect = { username: true, ...authorStateSelect } as const;
const nameOf = (u: (AuthorStateFields & { username: string | null }) | null | undefined) =>
  u && authorState(u) === "listed" ? u.username : null;

const vote = (value: number) => (value > 0 ? "up" : "down");

/** A photo to copy into the ZIP: the largest rendition, from wherever it lives now. */
export type ExportMediaFile = { path: string; bucket: "MEDIA" | "VAULT"; key: string };

export type CollectedExport = {
  files: Record<ExportFileName, unknown>;
  media: ExportMediaFile[];
};

function largest(variants: unknown): MediaVariant | null {
  const all = Object.values(parseVariants(variants)).filter((v): v is MediaVariant => !!v?.key);
  return all.sort((a, b) => b.width * b.height - a.width * a.height)[0] ?? null;
}

function extension(key: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(key);
  return match ? match[1].toLowerCase() : "bin";
}

/** `null` if the user doesn't exist. */
const SESSION_EXPORT = {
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

type SessionRow = {
  createdAt: Date;
  lastUsedAt: Date;
  signInIp: string | null;
  lastIp: string | null;
  city: string | null;
  country: string | null;
  network: string | null;
  revokedAt: Date | null;
  revokedReason: string | null;
};

/** One sign-in for sessions.json (#266); the "This wasn't me" token hash is left out. */
const sessionEntry = (s: SessionRow) => ({
  signedInAt: s.createdAt,
  lastUsedAt: s.lastUsedAt,
  signInIp: s.signInIp,
  lastIp: s.lastIp,
  place: [s.city, s.country].filter(Boolean).join(", ") || null,
  network: s.network,
  endedAt: s.revokedAt,
  endReason: s.revokedReason,
});

export async function collectUserData(userId: string): Promise<CollectedExport | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      emailVerified: true,
      universityEmail: true,
      universityEmailVerifiedAt: true,
      image: true,
      bannerImageUrl: true,
      passwordHash: true,
      karmaScore: true,
      postKarma: true,
      commentKarma: true,
      createdAt: true,
      preferences: {
        select: {
          interfaceLanguage: true,
          theme: true,
          doNotTranslate: true,
          platformUpdateEmails: true,
          hideCommunities: true,
          hidePosts: true,
          hideComments: true,
          whoCanMessage: true,
        },
      },
      policyAcceptances: { select: { policy: true, version: true, acceptedAt: true }, orderBy: { acceptedAt: "asc" } },
      preferenceChanges: { select: { key: true, value: true, changedAt: true }, orderBy: { changedAt: "asc" } },
      globalMod: { select: { promotedAt: true, permissions: true } },
      accounts: { select: { provider: true, providerAccountId: true } },
      twoFactorEnabledAt: true,
      twoFactorResetAt: true,
      // Never the secret, or the hash of a code or device token.
      twoFactorMethods: { select: { type: true, createdAt: true, confirmedAt: true }, orderBy: { createdAt: "asc" } },
      recoveryCodes: { select: { createdAt: true, usedAt: true }, orderBy: { createdAt: "asc" } },
      trustedDevices: {
        select: { label: true, client: true, createdAt: true, lastUsedAt: true, expiresAt: true, revokedAt: true },
        orderBy: { createdAt: "asc" },
      },
      // Never who gave it.
      badges: {
        select: { source: true, verifiedEmail: true, grantedAt: true, badge: { select: { name: true } } },
        orderBy: { grantedAt: "asc" },
      },
    },
  });
  if (!user) return null;

  const community = { select: { name: true } } as const;
  const postRef = { select: { id: true, createdAt: true, community } } as const;
  const commentRef = { select: { id: true, createdAt: true, post: postRef } } as const;

  const [
    posts,
    comments,
    postVotes,
    commentVotes,
    savedPosts,
    savedComments,
    memberships,
    moderations,
    owned,
    invitesSent,
    invitesReceived,
    blocks,
    reports,
    restrictions,
    notifications,
    events,
    eventsCreated,
    modActions,
    messagesSent,
    messagesReceived,
    media,
    origins,
    webSessions,
    mobileSessions,
  ] = await Promise.all([
    prisma.post.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        body: true,
        content: true,
        linkUrl: true,
        status: true,
        isDeleted: true,
        isNsfw: true,
        isSpoiler: true,
        isPinned: true,
        upvotes: true,
        downvotes: true,
        createdAt: true,
        updatedAt: true,
        community,
        flair: { select: { name: true } },
        editHistory: {
          orderBy: { changedAt: "asc" },
          select: { previousTitle: true, previousBody: true, previousContent: true, previousLinkUrl: true, changedAt: true },
        },
        // A moderator only removes a post that isn't deleted yet, so this tells whose doing it was.
        modLogs: { where: { action: "REMOVE_POST" }, take: 1, select: { id: true } },
        media: { where: { userId, status: "READY" }, orderBy: { position: "asc" }, select: { id: true } },
      },
    }),
    prisma.comment.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        parentCommentId: true,
        body: true,
        content: true,
        isDeleted: true,
        removedByMod: true,
        isPinned: true,
        upvotes: true,
        downvotes: true,
        createdAt: true,
        updatedAt: true,
        post: postRef,
        editHistory: { orderBy: { changedAt: "asc" }, select: { previousBody: true, previousContent: true, changedAt: true } },
        media: { where: { userId, status: "READY" }, select: { id: true } },
      },
    }),
    prisma.postVote.findMany({ where: { userId }, select: { voteValue: true, votedAt: true, post: postRef } }),
    prisma.commentVote.findMany({
      where: { userId },
      select: { voteValue: true, votedAt: true, comment: commentRef },
    }),
    prisma.savedPost.findMany({ where: { userId }, orderBy: { savedAt: "asc" }, select: { savedAt: true, post: postRef } }),
    prisma.savedComment.findMany({
      where: { userId },
      orderBy: { savedAt: "asc" },
      select: { savedAt: true, comment: commentRef },
    }),
    prisma.communityMember.findMany({ where: { userId }, orderBy: { joinedAt: "asc" }, select: { joinedAt: true, community } }),
    prisma.communityModerator.findMany({
      where: { userId },
      orderBy: { assignedAt: "asc" },
      select: { assignedAt: true, canManageSettings: true, canManagePosts: true, canRestrictUsers: true, community },
    }),
    prisma.community.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: "asc" },
      select: { name: true, isUserProfile: true, status: true, createdAt: true },
    }),
    prisma.communityInvite.findMany({
      where: { inviterId: userId },
      orderBy: { createdAt: "asc" },
      select: { status: true, createdAt: true, community, invitee: { select: { username: true } } },
    }),
    prisma.communityInvite.findMany({
      where: { inviteeId: userId },
      orderBy: { createdAt: "asc" },
      select: { status: true, createdAt: true, community, inviter: { select: { username: true } } },
    }),
    prisma.userBlock.findMany({
      where: { blockerId: userId },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true, blocked: { select: { username: true } } },
    }),
    prisma.report.findMany({
      where: { reporterId: userId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        createdAt: true,
        postId: true,
        commentId: true,
        messageId: true,
        category: true,
        categoryDetail: true,
        customReason: true,
        status: true,
        platformStatus: true,
        community,
        rule: { select: { title: true } },
        reportedUser: { select: { username: true } },
      },
    }),
    prisma.communityRestriction.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      // Never the moderator: the AC keeps who restricted the user private.
      select: { type: true, reason: true, expiresAt: true, createdAt: true, community },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: {
        type: true,
        postId: true,
        commentId: true,
        note: true,
        details: true,
        conversationId: true,
        community,
        invite: { select: { community } },
        badge: { select: { name: true } },
        report: { select: { category: true } },
        isRead: true,
        createdAt: true,
        actor: { select: personSelect },
      },
    }),
    prisma.eventParticipant.findMany({
      where: { userId },
      orderBy: { joinedAt: "asc" },
      select: {
        joinedAt: true,
        event: { select: { id: true, createdAt: true, startTime: true, endTime: true, community } },
      },
    }),
    prisma.event.findMany({
      where: { creatorId: userId },
      orderBy: { createdAt: "asc" },
      select: { id: true, postId: true, title: true, description: true, startTime: true, endTime: true, createdAt: true, community },
    }),
    // What the user did as a moderator. Without `details` and the person concerned: those are about others.
    prisma.modLog.findMany({
      where: { moderatorId: userId },
      orderBy: { createdAt: "asc" },
      select: { action: true, targetPostId: true, targetCommentId: true, createdAt: true, community },
    }),
    // Direct messages (#59): everything you sent, including what you deleted.
    prisma.message.findMany({
      where: { senderId: userId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        conversationId: true,
        body: true,
        createdAt: true,
        deletedAt: true,
        removedAt: true,
        conversation: {
          select: { participants: { where: { userId: { not: userId } }, select: { user: { select: personSelect } } } },
        },
      },
    }),
    // What others sent you, as far as the inbox shows it (`toMessage`).
    prisma.message.findMany({
      where: { senderId: { not: userId }, conversation: { participants: { some: { userId } } } },
      orderBy: { createdAt: "asc" },
      select: { ...messageSelect, sender: { select: personSelect } },
    }),
    prisma.media.findMany({
      where: { userId, status: "READY" },
      orderBy: { uploadedAt: "asc" },
      select: {
        id: true,
        purpose: true,
        postId: true,
        commentId: true,
        caption: true,
        altText: true,
        variants: true,
        sha256: true,
        location: true,
        uploadedAt: true,
        attachedAt: true,
      },
    }),
    // The user's own activity records (#267, KVKK art. 11).
    prisma.contentOrigin.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { action: true, targetId: true, createdAt: true, ip: true, port: true, client: true, userAgent: true },
    }),
    prisma.webSession.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { ...SESSION_EXPORT, userAgent: true },
    }),
    prisma.mobileSession.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { ...SESSION_EXPORT, deviceName: true, platform: true, appBuild: true, pushToken: { select: { mutedTypes: true } } },
    }),
  ]);

  // Files a global moderator blocked (#102) are listed but never handed out again.
  const hashes = media.flatMap((m) => (m.sha256 ? [m.sha256] : []));
  const blocked = new Set(
    hashes.length
      ? (await prisma.blockedMediaHash.findMany({ where: { sha256: { in: hashes } }, select: { sha256: true } })).map(
          (b) => b.sha256
        )
      : []
  );

  const mediaFiles: ExportMediaFile[] = [];
  const mediaPath = new Map<string, string | null>();
  for (const m of media) {
    const variant = largest(m.variants);
    const path = variant && !(m.sha256 && blocked.has(m.sha256)) ? `${MEDIA_FOLDER}/${m.id}.${extension(variant.key)}` : null;
    mediaPath.set(m.id, path);
    if (path && variant) mediaFiles.push({ path, bucket: m.location === "VAULT" ? "VAULT" : "MEDIA", key: variant.key });
  }
  const filesOf = (items: { id: string }[]) => items.map((m) => mediaPath.get(m.id) ?? null).filter(Boolean);

  const files: Record<ExportFileName, unknown> = {
    "profile.json": {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      emailVerifiedAt: user.emailVerified,
      universityEmail: user.universityEmail,
      universityEmailVerifiedAt: user.universityEmailVerifiedAt,
      joinedAt: user.createdAt,
      karma: { total: user.karmaScore, posts: user.postKarma, comments: user.commentKarma },
      profilePicture: user.image,
      banner: user.bannerImageUrl,
      // No row until something is changed; anyone can write to them then.
      preferences: { ...user.preferences, whoCanMessage: user.preferences?.whoCanMessage ?? "EVERYONE" },
      globalModerator: user.globalMod ? { since: user.globalMod.promotedAt, permissions: user.globalMod.permissions } : null,
    },
    "agreements.json": {
      policies: user.policyAcceptances.map((a) => ({ policy: a.policy, version: a.version, acceptedAt: a.acceptedAt })),
      preferenceChanges: user.preferenceChanges.map((c) => ({ preference: c.key, value: c.value, changedAt: c.changedAt })),
    },
    "sign-in-methods.json": {
      password: Boolean(user.passwordHash),
      providers: [...new Set(user.accounts.map((a) => a.provider))],
      linkedAccounts: user.accounts.map((a) => ({ provider: a.provider, accountId: a.providerAccountId })),
    },
    "two-factor.json": {
      enabledAt: user.twoFactorEnabledAt,
      resetScheduledFor: user.twoFactorResetAt,
      methods: user.twoFactorMethods.map((m) => ({ type: m.type, addedAt: m.createdAt, confirmedAt: m.confirmedAt })),
      recoveryCodes: user.recoveryCodes,
      rememberedDevices: user.trustedDevices.map((d) => ({
        device: d.label,
        kind: d.client === "WEB" ? "web" : "app",
        rememberedAt: d.createdAt,
        lastUsedAt: d.lastUsedAt,
        until: d.expiresAt,
        removedAt: d.revokedAt,
      })),
    },
    "badges.json": user.badges.map((b) => ({
      badge: b.badge.name,
      given: b.source === "SELF_VERIFIED" ? "verified by you" : "by the AreSocial team",
      verifiedEmail: b.verifiedEmail,
      since: b.grantedAt,
    })),
    "posts.json": posts.map((p) => ({
      id: p.id,
      url: postUrl(p),
      community: p.community.name,
      title: p.title,
      text: p.body,
      content: p.content,
      link: p.linkUrl,
      flair: p.flair?.name ?? null,
      status: p.status,
      deletedByYou: p.isDeleted && p.modLogs.length === 0,
      removedByModerator: p.isDeleted && p.modLogs.length > 0,
      nsfw: p.isNsfw,
      spoiler: p.isSpoiler,
      pinned: p.isPinned,
      upvotes: p.upvotes,
      downvotes: p.downvotes,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      earlierVersions: p.editHistory.map((h) => ({
        title: h.previousTitle,
        text: h.previousBody,
        content: h.previousContent,
        link: h.previousLinkUrl,
        replacedAt: h.changedAt,
      })),
      photos: filesOf(p.media),
    })),
    "comments.json": comments.map((c) => ({
      id: c.id,
      post: postRefEntry(c.post),
      replyTo: c.parentCommentId,
      text: c.body,
      content: c.content,
      deletedByYou: c.isDeleted && !c.removedByMod,
      removedByModerator: c.removedByMod,
      pinned: c.isPinned,
      upvotes: c.upvotes,
      downvotes: c.downvotes,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      earlierVersions: c.editHistory.map((h) => ({ text: h.previousBody, content: h.previousContent, replacedAt: h.changedAt })),
      photos: filesOf(c.media),
    })),
    "votes.json": {
      posts: postVotes.map((v) => ({ post: postRefEntry(v.post), vote: vote(v.voteValue), votedAt: v.votedAt })),
      comments: commentVotes.map((v) => ({
        comment: { id: v.comment.id, createdAt: v.comment.createdAt },
        post: postRefEntry(v.comment.post),
        vote: vote(v.voteValue),
        votedAt: v.votedAt,
      })),
    },
    "saved.json": {
      posts: savedPosts.map((s) => ({ post: postRefEntry(s.post), savedAt: s.savedAt })),
      comments: savedComments.map((s) => ({
        comment: { id: s.comment.id, createdAt: s.comment.createdAt },
        post: postRefEntry(s.comment.post),
        savedAt: s.savedAt,
      })),
    },
    "communities.json": {
      memberOf: memberships.map((m) => ({ community: m.community.name, joinedAt: m.joinedAt })),
      moderatorOf: moderations.map((m) => ({
        community: m.community.name,
        since: m.assignedAt,
        permissions: {
          manageSettings: m.canManageSettings,
          managePosts: m.canManagePosts,
          restrictUsers: m.canRestrictUsers,
        },
      })),
      owned: owned.map((c) => ({ community: c.name, profileCommunity: c.isUserProfile, status: c.status, createdAt: c.createdAt })),
    },
    "invites.json": {
      sent: invitesSent.map((i) => ({ community: i.community.name, to: i.invitee.username, status: i.status, sentAt: i.createdAt })),
      received: invitesReceived.map((i) => ({
        community: i.community.name,
        from: i.inviter.username,
        status: i.status,
        receivedAt: i.createdAt,
      })),
    },
    "blocks.json": blocks.map((b) => ({ username: b.blocked.username, blockedAt: b.createdAt })),
    "reports.json": reports.map((r) => ({
      id: r.id,
      filedAt: r.createdAt,
      community: r.community?.name ?? null,
      about: {
        postId: r.postId,
        commentId: r.commentId,
        messageId: r.messageId,
        username: r.reportedUser?.username ?? null,
      },
      reason: r.category ?? null,
      reasonDetail: r.categoryDetail,
      communityRule: r.rule?.title ?? null,
      yourWords: r.customReason,
      status: r.status,
      platformStatus: r.platformStatus,
    })),
    "restrictions.json": restrictions.map((r) => ({
      community: r.community.name,
      type: r.type,
      reason: r.reason,
      from: r.createdAt,
      until: r.expiresAt,
    })),
    "notifications.json": notifications.map((n) => ({
      type: n.type,
      from: nameOf(n.actor),
      postId: n.postId,
      commentId: n.commentId,
      conversationId: n.conversationId,
      community: n.community?.name ?? n.invite?.community.name ?? null,
      badge: n.badge?.name ?? null,
      // What a reported thing was reported for; never who reported it.
      reportCategory: n.report?.category ?? null,
      // A moderator's reason, or the signature the antivirus matched.
      reason: n.note,
      // A moderation decision about them (#537), or their new role.
      ...(n.type === "MODERATION" && { decision: n.details }),
      ...(n.type === "COMMUNITY_ROLE" && { role: n.details }),
      read: n.isRead,
      createdAt: n.createdAt,
    })),
    "events.json": {
      signedUpFor: events.map((e) => ({
        eventId: e.event.id,
        community: e.event.community.name,
        createdAt: e.event.createdAt,
        startsAt: e.event.startTime,
        endsAt: e.event.endTime,
        signedUpAt: e.joinedAt,
      })),
      created: eventsCreated.map((e) => ({
        eventId: e.id,
        postId: e.postId,
        community: e.community.name,
        title: e.title,
        description: e.description,
        createdAt: e.createdAt,
        startsAt: e.startTime,
        endsAt: e.endTime,
      })),
    },
    "moderation-actions.json": modActions.map((a) => ({
      action: a.action,
      community: a.community?.name ?? null,
      postId: a.targetPostId,
      commentId: a.targetCommentId,
      at: a.createdAt,
    })),
    "messages.json": {
      sent: messagesSent.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        to: nameOf(m.conversation.participants[0]?.user),
        text: m.body,
        sentAt: m.createdAt,
        state: m.deletedAt ? "deleted" : m.removedAt ? "removed" : "visible",
        deletedAt: m.deletedAt,
        // As in the inbox, a message they deleted stays just that (#461).
        removedByModeratorAt: m.deletedAt ? null : m.removedAt,
      })),
      received: messagesReceived.map((m) => {
        const { id, conversationId, body, state } = toMessage(m, userId);
        return { id, conversationId, from: nameOf(m.sender), text: body, sentAt: m.createdAt, state };
      }),
    },
    "media.json": media.map((m) => ({
      id: m.id,
      file: mediaPath.get(m.id) ?? null,
      purpose: m.purpose,
      postId: m.postId,
      commentId: m.commentId,
      caption: m.caption,
      altText: m.altText,
      uploadedAt: m.uploadedAt,
      usedAt: m.attachedAt,
    })),
    "sessions.json": [
      ...webSessions.map((s) => ({ kind: "web", ...sessionEntry(s), browser: s.userAgent })),
      ...mobileSessions.map((s) => ({ kind: "app", ...sessionEntry(s), device: s.deviceName, platform: s.platform, appBuild: s.appBuild, mutedNotifications: s.pushToken?.mutedTypes ?? [] })),
    ],
    "activity-records.json": origins.map((o) => ({
      action: o.action,
      id: o.targetId,
      at: o.createdAt,
      ip: o.ip,
      port: o.port,
      client: o.client,
      userAgent: o.userAgent,
    })),
  };

  return { files, media: mediaFiles };
}

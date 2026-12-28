import { prisma } from "@/lib/prisma";
import type { ExportFileName } from "@/lib/data-export/files";

/**
 * Every link to a user in the database, and what happens to it. A new one
 * fails a test until it is added here, so decide:
 *
 * - `deletion` (#413, account-deletion-final.test.ts): `true` when the final
 *   deletion leaves no row, or why the rows stay.
 * - `export` (#473, data-export.test.ts): the files of "Download your data"
 *   it is in, or why it is left out.
 *
 * Tables that reach a user another way (PushToken through its session) are
 * not seen by these tests.
 */
export type ExportDecision = ExportFileName[] | string;

/** Every foreign key to "User". */
export const LINKS_TO_A_USER: Record<string, { deletion: true | string; export: ExportDecision }> = {
  "Account.userId": { deletion: true, export: ["sign-in-methods.json"] },
  "CommunityInvite.inviteeId": { deletion: true, export: ["invites.json"] },
  "CommunityInvite.inviterId": { deletion: true, export: ["invites.json"] },
  "CommunityMember.userId": { deletion: true, export: ["communities.json"] },
  "CommunityModerator.userId": { deletion: true, export: ["communities.json"] },
  "DataExport.userId": { deletion: true, export: "the list of exports itself" },
  "EventParticipant.userId": { deletion: true, export: ["events.json"] },
  "Notification.userId": { deletion: true, export: ["notifications.json"] },
  "PolicyAcceptance.userId": { deletion: true, export: ["agreements.json"] },
  "PreferenceChange.userId": { deletion: true, export: ["agreements.json"] },
  "RecoveryCode.userId": { deletion: true, export: ["two-factor.json"] },
  "SavedComment.userId": { deletion: true, export: ["saved.json"] },
  "SavedPost.userId": { deletion: true, export: ["saved.json"] },
  "Session.userId": { deletion: true, export: "holds only a token; sign-ins are in sessions.json" },
  "TrustedDevice.userId": { deletion: true, export: ["two-factor.json"] },
  "TwoFactorChallenge.userId": { deletion: true, export: "a sign-in in progress, gone within minutes" },
  "TwoFactorMethod.userId": { deletion: true, export: ["two-factor.json"] },
  "UserBadge.userId": { deletion: true, export: ["badges.json"] },
  "UserBlock.blockedId": { deletion: true, export: "other people's blocks stay private" },
  "UserBlock.blockerId": { deletion: true, export: ["blocks.json"] },
  "UserPreference.userId": { deletion: true, export: ["profile.json"] },
  "Comment.userId": { deletion: "content, shown as [deleted]", export: ["comments.json"] },
  "CommentVote.userId": { deletion: "other people's karma counts it", export: ["votes.json"] },
  "Community.deletedById": { deletion: "who closed the community", export: ["moderation-actions.json"] },
  "Community.linkedUserId": { deletion: "a community, not used for accounts yet", export: "not used for accounts yet" },
  "Community.ownerId": { deletion: "handed over; a closed community keeps its last owner", export: ["communities.json"] },
  "CommunityRestriction.moderatorId": { deletion: "who decided it", export: ["moderation-actions.json"] },
  "CommunityRestriction.userId": { deletion: "moderation record", export: ["restrictions.json"] },
  "ConversationParticipant.userId": { deletion: "the other person keeps the conversation", export: ["messages.json"] },
  "Event.creatorId": { deletion: "the event belongs to its community (#398)", export: ["events.json"] },
  "GlobalModerator.userId": { deletion: "already gone: the role ends when the deletion is requested", export: ["profile.json"] },
  "Media.userId": { deletion: "photos of kept content; the avatar and banner are deleted", export: ["media.json"] },
  "Message.removedById": { deletion: "who removed the message", export: ["moderation-actions.json"] },
  "Message.senderId": { deletion: "the other person keeps the conversation", export: ["messages.json"] },
  "MobileSession.userId": { deletion: "legal retention period (#266)", export: ["sessions.json"] },
  "ModLog.moderatorId": { deletion: "moderation record", export: ["moderation-actions.json"] },
  "ModLog.targetUserId": { deletion: "moderation record", export: "would show who decided; decisions about them are in restrictions.json and notifications.json" },
  "Notification.actorId": { deletion: "someone else's notification", export: "someone else's notification" },
  "Post.userId": { deletion: "content, shown as [deleted]", export: ["posts.json"] },
  "PostVote.userId": { deletion: "other people's karma counts it", export: ["votes.json"] },
  "Report.reportedUserId": { deletion: "moderation record", export: "reporters stay private" },
  "Report.reporterId": { deletion: "moderation record", export: ["reports.json"] },
  "UploadSwitch.updatedById": { deletion: "who changed the setting", export: ["moderation-actions.json"] },
  "UserBadge.grantedById": { deletion: "someone else's badge", export: ["moderation-actions.json"] },
  "WebSession.userId": { deletion: "legal retention period (#266)", export: ["sessions.json"] },
};

/** Columns that hold a user's id without a foreign key, so that the row can outlive the account. */
export const PLAIN_USER_IDS: Record<string, ExportDecision> = {
  "BlockedMediaHash.blockedById": "a team decision about a file",
  "Comment.removedById": ["moderation-actions.json"],
  "ContentOrigin.userId": ["activity-records.json"],
  "Conversation.startedById": "who wrote first shows in messages.json",
  "EvidenceAccessLog.actorId": "the log of an investigation",
  "EvidenceAccessLog.targetUserId": "the log of an investigation",
  "LegalHold.releasedById": "the log of an investigation",
  "LegalHold.setById": "the log of an investigation",
  "LinkPreview.imageRemovedById": ["moderation-actions.json"],
  "MediaEvidence.userId": "kept as evidence; the README says so",
  "Post.removedById": ["moderation-actions.json"],
  "RevokedStaffEmail.revokedById": ["moderation-actions.json"],
};

/** Columns of UserPreference that aren't a preference. Every other one must be in profile.json. */
export const NOT_A_PREFERENCE = ["userId", "updatedAt"];

/** The foreign keys to "User" the database has now. */
export const linksToAUser = () => prisma.$queryRaw<{ table: string; column: string }[]>`
  SELECT c.relname::text AS "table", a.attname::text AS "column"
  FROM pg_constraint k
  JOIN pg_class c ON c.oid = k.conrelid
  JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = ANY (k.conkey)
  WHERE k.contype = 'f' AND k.confrelid = '"User"'::regclass`;

/** The columns named like a user's id ("userId", "targetUserId", "removedById", "actorId") the database has now. */
export const userIdColumns = () => prisma.$queryRaw<{ table: string; column: string }[]>`
  SELECT table_name::text AS "table", column_name::text AS "column"
  FROM information_schema.columns
  WHERE table_schema = current_schema() AND data_type = 'uuid' AND column_name ~ '(^u|U)serId$|ById$|^actorId$'`;

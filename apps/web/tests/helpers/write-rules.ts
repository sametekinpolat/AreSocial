/**
 * What each restriction does to each write in a community (#465). Adding a
 * write? See "Adding a write" in docs/api/README.md.
 *
 * tests/integration/write-rules.test.ts runs every cell, through the API
 * route and through the server action. tests/unit/write-rules.test.ts fails
 * while a write route or server action is missing here.
 */

/** Why a write is refused: the API's code, and what the person reads on both clients. */
export const REFUSALS = {
  banned: { codes: ["FORBIDDEN"], text: /^You are banned from this community\./ },
  muted: { codes: ["FORBIDDEN"], text: /^You are muted in this community and can't post or comment\./ },
  closed: { codes: ["FORBIDDEN"], text: /^This community is closed\./ },
  deletion: { codes: ["ACCOUNT_DELETION_PENDING"], text: /^Your account is scheduled for deletion\./ },
  // A ban ends the membership and the moderator role (#401), so these come first.
  notMember: { codes: ["FORBIDDEN"], text: /^You are not a member of that community\./ },
  notModerator: { codes: ["FORBIDDEN", "NOT_FOUND"], text: /^Unauthorized|^You don't have permission to manage posts\.|^This community doesn't exist\./ },
  // A block (#89). The person who was blocked isn't told.
  youBlocked: { codes: ["FORBIDDEN"], text: /^You blocked the author of this post\.|^Post not found\./ },
  hidden: { codes: ["NOT_FOUND"], text: /^This post doesn't exist or was removed\.|^(Post|Comment) not found\./ },
  noReply: { codes: ["FORBIDDEN"], text: /^You can't reply here\./ },
  noInvite: { codes: ["FORBIDDEN"], text: /^You can't invite this user to this community\./ },
  noMessage: { codes: ["FORBIDDEN"], text: /^You can't message this person\./ },
} as const;
export type Refusal = keyof typeof REFUSALS;

/** `allowed`, why it is refused, or `n/a` when the state can't touch this write. */
export type Outcome = "allowed" | Refusal | "n/a";
/**
 * A known gap: what happens `today` instead of the right result, and the
 * public issue about it. The test fails once it is fixed; then put the right
 * result in its place.
 */
export type KnownGap = { issue: number; today: Outcome };
export type Cell = Outcome | KnownGap;

/** `blocked`: the person blocked the other one (the author, the invited person, the organiser). `blockedBy`: the other way round. */
export const RESTRICTIONS = ["banned", "muted", "blocked", "blockedBy", "closed"] as const;
type Restriction = (typeof RESTRICTIONS)[number];

type Write = {
  /** Under `/api/v1`. */
  api: string;
  /** File and function in `src/actions`. */
  action: string;
  /** Nobody can write while their account waits for deletion, so that has no cell: it is always refused. */
  cells: Record<Restriction, Cell>;
};

const write = (api: string, action: string, banned: Cell, muted: Cell, blocked: Cell, blockedBy: Cell, closed: Cell): Write => ({
  api,
  action,
  cells: { banned, muted, blocked, blockedBy, closed },
});

const yes = "allowed";
const na = "n/a";

/** A moderator's work: only a ban stops it, because it ends the role. */
const byModerator = (api: string, action: string) => write(api, action, "notModerator", yes, yes, yes, yes);
/** The owner's: they can't be banned. */
const byOwner = (api: string, action: string) => write(api, action, na, yes, yes, yes, yes);

const MOD = "/communities/{name}/moderation";

// prettier-ignore
export const WRITES = {
  //                                                                                                     banned       muted    blocked       blockedBy    closed
  "new post":              write("POST /posts",                       "posts.ts createPostAction",         "notMember", "muted", na,           na,          "closed"),
  "edit a post":           write("PATCH /posts/{id}",                 "posts.ts updatePostAction",         "banned",    "muted", na,           na,          "closed"),
  "delete a post":         write("DELETE /posts/{id}",                "posts.ts deletePostAction",         yes,         yes,     na,           na,          yes),
  "vote on a post":        write("PUT /posts/{id}/vote",              "posts.ts votePostAction",           "banned",    yes,     "youBlocked", "hidden",    "closed"),
  "take a post vote back": write("PUT /posts/{id}/vote",              "posts.ts votePostAction",           yes,         yes,     "youBlocked", "hidden",    "closed"),
  "save a post":           write("PUT /posts/{id}/save",              "posts.ts savePostAction",           yes,         yes,     "youBlocked", "hidden",    yes),
  "new comment":           write("POST /posts/{id}/comments",         "comments.ts createCommentAction",   "banned",    "muted", "noReply",    "noReply",   "closed"),
  "edit a comment":        write("PATCH /comments/{id}",              "comments.ts editCommentAction",     "banned",    "muted", na,           na,          "closed"),
  "delete a comment":      write("DELETE /comments/{id}",             "comments.ts deleteCommentAction",   yes,         yes,     na,           na,          yes),
  "vote on a comment":     write("PUT /comments/{id}/vote",           "comments.ts voteCommentAction",     "banned",    yes,     "hidden",     "hidden",    "closed"),
  "take a comment vote back": write("PUT /comments/{id}/vote",        "comments.ts voteCommentAction",     yes,         yes,     "hidden",     "hidden",    "closed"),
  "save a comment":        write("PUT /comments/{id}/save",           "saved.ts setCommentSavedAction",    yes,         yes,     "hidden",     "hidden",    yes),
  "join":                  write("PUT /communities/{name}/membership", "communities.ts joinCommunityAction", "banned",  yes,     na,           na,          "closed"),
  // A ban already ended the membership.
  "leave":                 write("PUT /communities/{name}/membership", "communities.ts leaveCommunityAction", na,       yes,     na,           na,          yes),
  "send an invite":        write("POST /communities/{name}/invites",  "communities.ts sendInviteAction",   "banned",    yes,     "noInvite",   "noInvite",  "closed"),
  "accept an invite":      write("PUT /invites/{id}",                 "communities.ts respondToInviteAction", "banned", yes,     na,           na,          "closed"),
  "decline an invite":     write("PUT /invites/{id}",                 "communities.ts respondToInviteAction", yes,      yes,     na,           na,          yes),
  "RSVP":                  write("PUT /events/{id}/rsvp",             "events.ts rsvpEventAction",         "banned",    yes,     yes,          yes,         "closed"),
  "cancel an RSVP":        write("PUT /events/{id}/rsvp",             "events.ts rsvpEventAction",         yes,         yes,     yes,          yes,         "closed"),
  "report a post":         write("POST /reports",                     "reports.ts reportAction",           yes,         yes,     yes,          yes,         yes),
  "report a comment":      write("POST /reports",                     "reports.ts reportAction",           yes,         yes,     yes,          yes,         yes),
  "send a message":        write("POST /messages",                    "messages.ts sendMessageAction",     na,          na,      "noMessage",  "noMessage", na),
  "reply to a message":    write("POST /conversations/{id}/messages", "messages.ts replyAction",           na,          na,      "noMessage",  "noMessage", na),

  // An event publishes a post, so the rules for writing apply too (#400).
  "create an event":       write("POST /communities/{name}/events",   "events.ts createEventAction",       "notModerator", "muted", na,        na,          "closed"),

  "remove a post":              byModerator(`POST ${MOD}/posts/{id}/remove`,          "moderation.ts removePostAction"),
  "remove a comment":           byModerator(`POST ${MOD}/comments/{id}/remove`,       "moderation.ts removeCommentAction"),
  "restore a post":             byModerator(`POST ${MOD}/posts/{id}/restore`,         "moderation.ts restoreContentAction"),
  "restore a comment":          byModerator(`POST ${MOD}/comments/{id}/restore`,      "moderation.ts restoreContentAction"),
  "pin a post":                 byModerator(`PUT ${MOD}/posts/{id}/pin`,              "moderation.ts pinPostAction"),
  "change a post's flair":      byModerator(`PUT ${MOD}/posts/{id}/flair`,            "flairs.ts setPostFlairAction"),
  "hide a link preview":        byModerator(`PUT ${MOD}/posts/{id}/link-preview`,     "moderation.ts setLinkPreviewHiddenAction"),
  "resolve a report":           byModerator(`POST ${MOD}/reports/{id}`,               "moderation.ts resolveReportAction"),
  "dismiss a report":           byModerator(`POST ${MOD}/reports/{id}`,               "moderation.ts dismissReportAction"),
  "resolve a report with a ban": byModerator(`POST ${MOD}/reports/{id}`,              "moderation.ts resolveReportWithActionAction"),
  "mute someone":               byModerator(`POST ${MOD}/restrictions`,               "moderation.ts muteUserAction"),
  "ban someone":                byModerator(`POST ${MOD}/restrictions`,               "moderation.ts banUserAction"),
  "lift a restriction":         byModerator(`DELETE ${MOD}/restrictions/{id}`,        "moderation.ts revokeRestrictionAction"),
  "add a rule":                 byModerator("POST /communities/{name}/rules",         "communities.ts addRuleAction"),
  "change a rule":              byModerator("PATCH /communities/{name}/rules/{id}",   "moderation.ts updateRuleAction"),
  "delete a rule":              byModerator("DELETE /communities/{name}/rules/{id}",  "moderation.ts deleteRuleAction"),
  "reorder the rules":          byModerator("PUT /communities/{name}/rules/order",    "communities.ts reorderRulesAction"),
  "add a flair":                byModerator("POST /communities/{name}/flairs",        "flairs.ts createFlairAction"),
  "change a flair":             byModerator("PATCH /communities/{name}/flairs/{id}",  "flairs.ts updateFlairAction"),
  "delete a flair":             byModerator("DELETE /communities/{name}/flairs/{id}", "flairs.ts deleteFlairAction"),
  "reorder the flairs":         byModerator("PUT /communities/{name}/flairs/order",   "flairs.ts reorderFlairsAction"),
  "require a flair":            byModerator("PUT /communities/{name}/flairs/required", "flairs.ts setFlairRequiredAction"),

  "add a moderator":            byOwner("POST /communities/{name}/moderators",            "moderation.ts assignModeratorAction"),
  "change a moderator":         byOwner("PATCH /communities/{name}/moderators/{userId}",  "moderation.ts updateModeratorPermissionsAction"),
  "remove a moderator":         byOwner("DELETE /communities/{name}/moderators/{userId}", "moderation.ts removeModeratorAction"),
  "close the community":        write("PUT /communities/{name}/status", "moderation.ts closeCommunityAction", na, yes, yes, yes, na),
  "reopen the community":       byOwner("PUT /communities/{name}/status",                 "moderation.ts reopenCommunityAction"),
  "hand the community over":    byOwner("POST /communities/{name}/transfer",              "moderation.ts transferOwnershipAction"),
  "delete the community":       byOwner("DELETE /communities/{name}",                     "moderation.ts deleteCommunityAction"),
} satisfies Record<string, Write>;
export type WriteName = keyof typeof WRITES;

/**
 * Write routes and server actions without a row, with the reason. The ones
 * that need an account still refuse one that waits for deletion:
 * tests/unit/action-viewer.test.ts checks the actions, `withApi` the routes.
 */
export const WITHOUT_ROW: { reason: string; routes?: string[]; actions?: string[] }[] = [
  {
    reason: "Only reads",
    actions: [
      "auth.ts checkUsernameAvailability",
      "badges.ts findUsersForBadgesAction",
      "comments.ts loadCommentsAction",
      "comments.ts loadRepliesAction",
      "communities.ts loadCommunitiesAction",
      "feed.ts loadCommunityPostsAction",
      "feed.ts loadHomeFeedAction",
      "feed.ts loadProfileCommentsAction",
      "feed.ts loadProfilePostsAction",
      "flairs.ts getComposerFlairsAction",
      "media.ts getLinkPreviewAction",
      "media.ts getUploadStatusesAction",
      "media.ts getUploadSwitchesAction",
      "messages.ts loadConversationAction",
      "messages.ts loadInboxAction",
      "moderation.ts getCommunityReportsAction",
      "moderation.ts getModeratedCommentsAction",
      "moderation.ts getModeratedPostsAction",
      "moderation.ts getRemovedCommentsAction",
      "moderation.ts getRemovedPostMediaAction",
      "moderation.ts getRemovedPostsAction",
      "notifications.ts getNotificationsAction",
      "posts.ts getPostBodyAction",
      "reports.ts getPlatformReportsAction",
      "reports.ts getReportOptionsAction",
      "saved.ts getSavedCommentsAction",
      "saved.ts getSavedPostsAction",
    ],
  },
  {
    reason: "Signing in and out, signing up, and links from an email",
    routes: [
      "POST /api/auth/{...nextauth}",
      "POST /auth/confirm-email",
      "POST /auth/confirm-email/refuse",
      "POST /auth/forgot-password",
      "POST /auth/login",
      "POST /auth/login/two-factor",
      "POST /auth/login/two-factor/email",
      "POST /auth/logout",
      "POST /auth/logout-all",
      "POST /auth/refresh",
      "POST /auth/register",
      "POST /auth/resend-verification",
      "POST /auth/reset-password",
      "POST /auth/verification-status",
      "POST /auth/verify-email",
      "POST /auth/verify-email/check",
      "POST /auth/verify-email/refuse",
      "POST /auth/verify-staff",
      "POST /auth/verify-staff/refuse",
    ],
    actions: [
      "account-deletion.ts reauthenticateAction",
      "account-deletion.ts signOutFromDeletionAction",
      "auth.ts confirmNotMeAction",
      "auth.ts loginAction",
      "auth.ts loginTwoFactorAction",
      "auth.ts loginWithProvider",
      "auth.ts logoutAction",
      "auth.ts registerAction",
      "auth.ts requestPasswordResetAction",
      "auth.ts resendVerificationEmailAction",
      "auth.ts resetPasswordAction",
      "auth.ts sendTwoFactorEmailCodeAction",
      "email-links.ts confirmEmailChangeAction",
      "email-links.ts confirmStaffVerificationAction",
      "email-links.ts refuseEmailChangeAction",
      "email-links.ts refuseStaffVerificationAction",
      "two-factor.ts cancelTwoFactorResetByLinkAction",
      "verify.ts continueAfterVerifyAction",
      "verify.ts refuseSignUpAction",
      "verify.ts verifyWithPasswordAction",
    ],
  },
  {
    reason: "Your own account and settings, outside any community",
    routes: [
      "DELETE /me/deletion",
      "DELETE /me/email",
      "DELETE /me/push-token",
      "DELETE /me/sessions/{kind}/{id}",
      "DELETE /me/staff-verification",
      "DELETE /me/trusted-devices",
      "DELETE /me/trusted-devices/{id}",
      "DELETE /me/two-factor",
      "DELETE /me/two-factor/methods/{method}",
      "DELETE /me/two-factor/reset",
      "DELETE /me/university-email",
      "PATCH /me/profile",
      "POST /me/data-export",
      "POST /me/deletion",
      "POST /me/email",
      "POST /me/email/use-university",
      "POST /me/onboarding",
      "POST /me/password",
      "POST /me/password/add",
      "POST /me/push-token",
      "POST /me/sessions/sign-out-all",
      "POST /me/staff-verification",
      "POST /me/two-factor/email-code",
      "POST /me/two-factor/methods/{method}",
      "POST /me/two-factor/methods/{method}/confirm",
      "POST /me/two-factor/recovery-codes",
      "POST /me/university-email",
      "POST /me/username",
      "PUT /me/images",
      "PUT /me/messaging",
      "PUT /me/password",
      "PUT /me/preferences",
      "PUT /me/profile-privacy",
      "PUT /me/staff-verification/title",
    ],
    actions: [
      "account-deletion.ts cancelAccountDeletionAction",
      "account-deletion.ts requestAccountDeletionAction",
      "auth.ts chooseUsernameAction",
      "auth.ts setPasswordAction",
      "badges.ts cancelStaffVerificationAction",
      "badges.ts changeStaffTitleAction",
      "badges.ts requestStaffVerificationAction",
      "media.ts applyProfileImagesAction",
      "messages.ts setWhoCanMessageAction",
      "settings.ts cancelEmailChangeAction",
      "settings.ts cancelMembershipChangeAction",
      "settings.ts changePasswordAction",
      "settings.ts chooseUniversityContactAction",
      "settings.ts endOtherSessionsAction",
      "settings.ts endSessionAction",
      "settings.ts requestDataExportAction",
      "settings.ts requestEmailChangeAction",
      "settings.ts requestMembershipChangeAction",
      "settings.ts setProfilePrivacyAction",
      "settings.ts updateProfileAction",
      "settings.ts updateThemeAction",
      "sign-in-methods.ts addPasswordAction",
      "sign-in-methods.ts connectProviderAction",
      "sign-in-methods.ts disconnectProviderAction",
      "two-factor.ts cancelOwnTwoFactorResetAction",
      "two-factor.ts confirmTwoFactorMethodAction",
      "two-factor.ts disableTwoFactorAction",
      "two-factor.ts emailTwoFactorCodeAction",
      "two-factor.ts forgetAllTrustedDevicesAction",
      "two-factor.ts forgetTrustedDeviceAction",
      "two-factor.ts removeTwoFactorMethodAction",
      "two-factor.ts renewRecoveryCodesAction",
      "two-factor.ts startTwoFactorMethodAction",
    ],
  },
  {
    reason: "Your own inbox and list of blocked people: always open, whatever others decided",
    routes: [
      "DELETE /messages/{id}",
      "POST /me/notifications/read-all",
      "POST /me/notifications/{id}/read",
      "PUT /conversations/{id}/read",
      "PUT /me/blocks/{userId}",
    ],
    actions: [
      "blocks.ts blockUserAction",
      "blocks.ts unblockUserAction",
      "messages.ts deleteMessageAction",
      "messages.ts markConversationReadAction",
      "notifications.ts markAllReadAction",
      "notifications.ts markReadAction",
    ],
  },
  {
    reason: "Starts a new community, where nobody is restricted yet",
    routes: ["POST /communities"],
    actions: ["communities.ts createCommunityAction"],
  },
  {
    reason: "Prepares a post without publishing anything: the post that uses it has a row",
    routes: ["POST /link-previews", "POST /media/uploads", "POST /media/uploads/{id}/complete"],
    actions: ["media.ts completeUploadAction", "media.ts createUploadAction", "media.ts requestLinkPreviewAction"],
  },
  {
    reason: "Tools of the global moderators, who can't be banned from a community",
    routes: [
      "DELETE /communities/{name}/moderation/posts/{id}/link-preview/image",
      "POST /moderation/reports/{id}",
      "POST /moderation/reports/{id}/messages",
    ],
    actions: [
      "badges.ts assignBadgeAction",
      "badges.ts createBadgeAction",
      "badges.ts deleteBadgeAction",
      "badges.ts revokeBadgeAction",
      "badges.ts setBadgeActiveAction",
      "badges.ts updateBadgeAction",
      "evidence.ts blockFileAction",
      "evidence.ts exportActivityRecordsAction",
      "evidence.ts getEvidenceLogAction",
      "evidence.ts listBlockedFilesAction",
      "evidence.ts listLegalHoldsAction",
      "evidence.ts lookUpActivityRecordsAction",
      "evidence.ts openEvidenceFileAction",
      "evidence.ts searchEvidenceAction",
      "evidence.ts setLegalHoldAction",
      "evidence.ts setRecordLegalHoldAction",
      "evidence.ts unblockFileAction",
      "messages.ts reportedMessageContextAction",
      "moderated-accounts.ts cancelTwoFactorResetAction",
      "moderated-accounts.ts lookUpAccountAction",
      "moderated-accounts.ts requestTwoFactorResetAction",
      "moderation.ts removeLinkPreviewImageAction",
      "moderation.ts restoreCommunityAction",
      "reports.ts reviewPlatformReportAction",
      "upload-switches.ts setUploadSwitchAction",
    ],
  },
  { reason: "Only works on a developer's computer", routes: ["PUT /api/dev/uploads/{...path}"] },
];

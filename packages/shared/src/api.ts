import type { DraftChanged } from "./client-key";
import type { TwoFactorMethodName } from "./validations/two-factor";
import type { ServiceErrorCode } from "./result";
import type { BadgeDisplay } from "./badges";
import type { GoneBy, ModerationNotice, RoleNotice } from "./moderation";
import type { EmailLinkDetails, SignUpLinkDetails } from "./email-links";
import type { FeedPostData, LinkPreview } from "./posts";
import type { SearchOperator } from "./search-syntax";
import type { PushNotificationType } from "./validations/settings";
import type { WhoCanMessage } from "./validations/messages";
import type { FlairOption, ManagedFlair } from "./validations/flair";
import type { ProfileHidden, ProfilePrivacy } from "./validations/profile-privacy";

/**
 * Shapes of the HTTP API that the mobile app calls (`/api/v1`). Errors always
 * look like `{ error: { code, message } }`; `code` is stable, `message` is
 * user-facing text.
 */
export type ApiErrorCode =
  | ServiceErrorCode
  /** 401: missing, invalid or expired credentials or token. */
  | "UNAUTHORIZED"
  /** 403: the password was right, but the email isn't verified yet. */
  | "EMAIL_NOT_VERIFIED"
  /** 403: finish onboarding (password, username) before anything else. */
  | "ONBOARDING_REQUIRED"
  /** 403: the account is waiting for deletion; only cancelling or signing out works (#144). */
  | "ACCOUNT_DELETION_PENDING"
  /** 426: this app build is too old; only `/config` and signing out work (#432). */
  | "UPDATE_REQUIRED";

export type ApiError = { error: { code: ApiErrorCode; message: string } };

/** What the account must still do before it can use the app, like the web's onboarding redirects. */
export type Onboarding = {
  mustSetPassword: boolean;
  mustChooseUsername: boolean;
  /** No username yet: onboarding was never finished. */
  needsUsername: boolean;
  complete: boolean;
};

export type MobileTokens = {
  /** Send as `Authorization: Bearer <accessToken>`. */
  accessToken: string;
  /** ISO time; refresh shortly before it. */
  accessTokenExpiresAt: string;
  /** Keep in secure storage. Changes on every refresh: always store the newest one. */
  refreshToken: string;
};

export type MobileUser = { id: string; username: string | null; name: string | null };

/**
 * `POST /api/v1/auth/login`. With two-factor authentication on (#348) a
 * correct password answers `two_factor_required`: send a code with the
 * challenge to `/auth/login/two-factor`. No tokens exist until then.
 */
export type MobileLoginResponse = MobileSignedIn | TwoFactorRequired;

/**
 * Signed in. `trustedDeviceToken` comes only after "Remember this device"
 * (#348): keep it in secure storage, send it with the next password sign-in,
 * and drop it when the server stops accepting it.
 */
export type MobileSignedIn = {
  status: "signed_in";
  user: MobileUser;
  onboarding: Onboarding;
  trustedDeviceToken?: string;
} & MobileTokens;

/** The password was right; a code is needed (#348). */
export type TwoFactorRequired = {
  status: "two_factor_required";
  challenge: string;
  challengeExpiresAt: string;
  /** The methods the account has. Recovery codes always work too. */
  methods: TwoFactorMethodName[];
};

export type MobileRefreshResponse = MobileTokens & { onboarding: Onboarding };

/**
 * One batch of a list, for infinite scroll. Pass `nextCursor` back as
 * `?cursor=` to get the next batch; `null` means there is nothing more.
 * Cursors are opaque: don't build or change them.
 */
export type Page<T> = { items: T[]; nextCursor: string | null };

/* ── Read endpoints (#161) ─────────────────────────────────────────────── */

/** `GET /api/v1/me`: the signed-in account. Works before onboarding is done. */
export type MeResponse = {
  user: {
    id: string;
    username: string | null;
    name: string | null;
    /** Your own email; never sent for other people. */
    email: string | null;
    image: string | null;
    postKarma: number;
    commentKarma: number;
    createdAt: string;
    /** Has the global moderator role, with or without an authenticator app: shows "Mod tools" (#464). Missing from older servers. */
    isGlobalModerator?: boolean;
  };
  onboarding: Onboarding;
  /** Set while the account waits for deletion (#144): show only the cancel screen. */
  deletion: AccountDeletionStatus | null;
  /** Saved to the account (#269), so the app opens in the theme picked on the web. */
  preferences: { theme: "light" | "dark" | "system" };
};

/** A pending account deletion (#144). */
export type AccountDeletionStatus = { scheduledAt: string; removesContent: boolean };

/** `GET /api/v1/me/deletion`: what deleting the account would do. */
export type DeletionPlanResponse = {
  username: string | null;
  hasPassword: boolean;
  communities: {
    id: string;
    name: string;
    newOwner: { id: string; username: string | null } | null;
    via: "moderator" | "member" | "closed";
  }[];
  isGlobalModerator: boolean;
  isLastGlobalModerator: boolean;
  scheduledAt: string | null;
};

/** `POST /api/v1/me/deletion`: when the account will be deleted. Every session has ended. */
export type DeletionScheduledResponse = { scheduledAt: string; message: string };

export type CommunityRule = { id: string; title: string; description: string | null; displayOrder: number };

/** `username` is `null` for accounts without one: then `handle` is a display name, not a link. */
export type CommunityModerator = { userId: string; handle: string; username: string | null; image: string | null; badge?: BadgeDisplay | null };

export type CommunityEvent = {
  id: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  postId: string | null;
  participantCount: number;
  isParticipating: boolean;
};

/** `GET /api/v1/communities/{name}`: what the community page shows above its posts. */
export type CommunityResponse = {
  community: {
    id: string;
    name: string;
    description: string | null;
    isNsfw: boolean;
    ownerId: string;
    memberCount: number;
    rules: CommunityRule[];
    createdAt: string;
    /** Closed (#196): readable, but no new posts, comments, votes, members, events or RSVPs. */
    isClosed: boolean;
    /** Active flairs in display order (#320): the feed filter and the composer's choices. */
    flairs: FlairOption[];
    /** New posts must carry one of `flairs`. */
    flairRequired: boolean;
  };
  moderators: CommunityModerator[];
  /** The next upcoming events, soonest first. */
  events: CommunityEvent[];
  /** The viewer's place in the community; all `false` for guests. */
  viewer: {
    isMember: boolean;
    /** Banned here (#401): show that instead of Join. Missing from servers before it. */
    isBanned?: boolean;
    canManageSettings: boolean;
    canManagePosts: boolean;
    /** Mute and ban (#270). */
    canRestrictUsers: boolean;
    hasModerationAccess: boolean;
    /** Global moderators can also remove a link preview's image everywhere (#104). */
    isGlobalModerator: boolean;
  };
};

/* ── Sign-up and onboarding (#170) ────────────────────────────────────── */

/** Answers that only carry text to show, such as "check your email". */
export type MessageResponse = { message: string };

/** `PUT /api/v1/posts/{id}/vote` (#176): the post's counts after the vote. */
export type VoteResponse = { upvotes: number; downvotes: number; myVote: 1 | -1 | null };

/** `PUT /api/v1/comments/{id}/save` (#178). */
export type SaveResponse = { saved: boolean };

/**
 * `POST /api/v1/auth/register` and `POST /api/v1/me/onboarding`: a
 * verification link went to `email`. No tokens: verify, then sign in. When
 * `emailSent` is false the account exists but the email failed; offer a resend.
 */
export type VerificationSentResponse = {
  email: string;
  emailSent: boolean;
  /**
   * `POST /api/v1/auth/register` only (#306): the app's "same device" proof,
   * like the web's sign-up cookie. Keep it in secure storage; it is sent with
   * the verification link opened in the app (sign in at once) and to
   * `/auth/verification-status`. Given on every successful answer, so it
   * reveals nothing.
   */
  signupProof?: string;
};

/**
 * Whether a waiting "check your email" page can move on (#306): web
 * `GET /verify/status`, app `POST /api/v1/auth/verification-status`.
 * `pending` also answers a missing, wrong or expired proof, so it reveals
 * nothing. `signed-in` (web only): this browser already has a session,
 * because the link was opened in another tab.
 */
export type VerificationStatusResponse =
  | { status: "pending" }
  | { status: "verified"; email: string }
  | { status: "signed-in" };

/**
 * `POST /api/v1/auth/verify-email` (#272, #306). With the sign-up proof of
 * the device that registered, the link signs in too (`signed_in`, tokens
 * included). With the account's password (#397) it verifies; log in next with
 * `email` and that password. `message` is in both, for app builds that only
 * read it.
 */
export type VerifyEmailResponse = ({ status: "verified"; email: string } | MobileLoginResponse) & MessageResponse;

/** `POST /api/v1/auth/verify-email/check` (#397): which account a sign-up link is for, and whether this device made the sign-up. */
export type SignUpLinkResponse = SignUpLinkDetails;

/** `GET /api/v1/auth/username-available?username=` */
export type UsernameAvailability =
  | { status: "available" | "taken"; username: string }
  | { status: "invalid"; message: string };

/**
 * `PUT /api/v1/me/password` (#269): every other session ended. Store the new
 * access token; the refresh token stays the same.
 */
export type PasswordChangedResponse = { message: string } & Pick<MobileTokens, "accessToken" | "accessTokenExpiresAt">;

/* ── Two-factor authentication (#348) ──────────────────────────────────── */

/** `GET /api/v1/me/two-factor`. */
export type TwoFactorStatus = {
  enabled: boolean;
  methods: { method: TwoFactorMethodName; addedAt: string }[];
  /** Unused recovery codes left; 0 while 2FA is off. */
  recoveryCodesLeft: number;
  /** A global moderator without an authenticator app: show the set-up prompt instead of the moderation tools. */
  required: boolean;
  /** A community moderator or verified staff member without 2FA: show "Protect your account". */
  suggested: boolean;
  /** A moderator's reset waiting to take effect (#348), with when. */
  pendingResetAt: string | null;
};

/** `POST /api/v1/me/two-factor/methods/totp`: show the QR code (`uri`) and the secret to type in. */
export type TotpSetupResponse = { secret: string; uri: string };

/**
 * Confirming a method, and the other changes that end other sessions.
 * `recoveryCodes` comes once, when 2FA is turned on or a new set is made:
 * show them and never again. The access token keeps this phone signed in.
 */
export type TwoFactorChangedResponse = {
  message: string;
  recoveryCodes?: string[];
} & Partial<Pick<MobileTokens, "accessToken" | "accessTokenExpiresAt">>;

/** A remembered device in Settings → Devices (#348). */
export type TrustedDeviceItem = {
  id: string;
  kind: "web" | "mobile";
  /** "Chrome on Windows" or the phone's name. */
  label: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  /** The device asking. */
  current: boolean;
};

export type TrustedDevicesResponse = { items: TrustedDeviceItem[] };

/** `POST /api/v1/me/password` and `/me/username`: what onboarding still needs. */
export type OnboardingResponse = { onboarding: Onboarding };

/* ── Communities and events ───────────────────────────────────────────── */

/** One row of `GET /api/v1/communities`, with the viewer's membership. */
export type CommunityListItem = {
  id: string;
  name: string;
  description: string | null;
  isNsfw: boolean;
  memberCount: number;
  postCount: number;
  createdAt: string;
  /** Closed (#196): read-only, and nobody can join. */
  isClosed: boolean;
  /** Always `false` for guests. */
  isMember: boolean;
  /** The owner can't leave, so show "Owner" instead of a Leave button. */
  isOwner: boolean;
};

/**
 * `GET /api/v1/communities?sort=&cursor=` (#207): the directory, newest
 * (default) or most members first, 60 at a time. `nextCursor` is `null`
 * on the last page.
 */
export type CommunitiesResponse = { communities: CommunityListItem[]; nextCursor: string | null };

/** `GET /api/v1/communities?q=` (#421): the best matches among every community, best first. */
export type CommunitySearchResults = {
  communities: CommunityListItem[];
  /** More communities match than these. */
  more: boolean;
  /**
   * The name to offer for a new community, and whether it is taken, maybe by
   * a community that can't be shown. `null` if the text makes no valid name.
   */
  nameCheck: { name: string; taken: boolean } | null;
};
export type CommunitySearchResponse = CommunitySearchResults & { nextCursor: null };

/** `POST /api/v1/communities`: the new community's name, as stored. */
export type CreateCommunityResponse = { name: string };

/** `PUT /api/v1/communities/{name}/membership`. */
export type MembershipResponse = { isMember: boolean; memberCount: number };

/** `POST /api/v1/communities/{name}/events`: the event and its pinned announcement post. */
export type CreateEventResponse = { eventId: string; postId: string } & DraftChanged;

/** `PUT /api/v1/events/{id}/rsvp`. */
export type RsvpResponse = { going: boolean; participantCount: number };

/* ── Posting (#180) ───────────────────────────────────────────────────── */

/** `GET /api/v1/me/communities`: where you can post (joined and not closed), most recently joined first. */
export type JoinedCommunity = { id: string; name: string };

/**
 * `POST /api/v1/media/uploads`: where to `PUT` the file. Send `headers`
 * exactly as given (they are signed), then call `.../{id}/complete`.
 */
export type UploadTicket = {
  id: string;
  uploadUrl: string;
  /** Headers the PUT must send exactly as given (they are signed). */
  headers: Record<string, string>;
  expiresIn: number;
};

/** An upload's progress: `.../complete` and `GET /api/v1/media/uploads?ids=`. */
export type UploadStatus = {
  id: string;
  status: "pending" | "processing" | "ready" | "failed";
  /** Display rendition, once ready. */
  url: string | null;
  width: number | null;
  height: number | null;
  error: string | null;
};

/** `POST /api/v1/link-previews` and `GET .../{id}`: poll until it isn't pending. */
export type LinkPreviewState = {
  id: string;
  status: "pending" | "ready" | "failed";
  preview: LinkPreview | null;
};

/* ── Profiles (#163) ──────────────────────────────────────────────────── */

/** A comment in a profile's Comments tab, with the post it's on. */
export type ProfileComment = {
  id: string;
  body: string;
  score: number;
  createdAt: string;
  postId: string;
  postTitle: string;
  communityName: string;
  /** The author's profile photo (#265); `null` without one, or when the author is hidden. */
  authorImage: string | null;
};

/** A comment in your Saved list (#108): a profile comment plus who wrote it. */
export type SavedCommentItem = ProfileComment & {
  authorHandle: string;
  authorUsername: string | null;
};

/** A community in a profile's Communities tab. */
export type ProfileCommunity = {
  id: string;
  name: string;
  description: string | null;
  isNsfw: boolean;
  memberCount: number;
  /** Whether the viewer is a member; `false` for guests. */
  viewerIsMember: boolean;
};

/**
 * `GET /api/v1/users/{username}`: a profile's header, stats, communities and
 * the communities they moderate. Posts and comments come in pages from
 * `/posts` and `/comments`.
 */
export type UserProfileResponse = {
  user: {
    id: string;
    username: string;
    /** Display name; `null` when they haven't set one. */
    name: string | null;
    image: string | null;
    bannerImageUrl: string | null;
    postKarma: number;
    commentKarma: number;
    createdAt: string;
  };
  isOwnProfile: boolean;
  /** You blocked them: their posts and comments aren't sent. */
  viewerHasBlocked: boolean;
  /**
   * Lists they hid from you (#317): show "u/name has made their … private."
   * in place of the tab. Hidden lists are empty and their counts `null`; the
   * posts and comments endpoints answer `403 HIDDEN_BY_USER`.
   */
  hidden: ProfileHidden;
  /**
   * Lists they hid from others that you can still see (#317), because it's
   * you or you're a global moderator: show "Hidden from others" above them.
   */
  hiddenFromOthers: ProfileHidden;
  stats: { posts: number | null; comments: number | null; communities: number | null };
  communities: ProfileCommunity[];
  moderates: { name: string; role: "owner" | "moderator" }[];
  /** Staff title, global moderator and team badges, in display order (#138). */
  badges: BadgeDisplay[];
};

/** `PATCH /api/v1/me/profile`: your profile after the change. */
export type UpdateProfileResponse = { user: { id: string; username: string | null; name: string | null } };

/** What a report is about (#163). */
export type ReportTargetKind = "post" | "comment" | "user" | "message";
export type ReportTargetRef = { kind: ReportTargetKind; id: string };

/**
 * `GET /api/v1/reports/options`: the community whose rules the form can
 * offer, or `null`. Site-wide categories always come from
 * `REPORT_CATEGORIES` in `@aresocial/shared/reports/categories`.
 */
export type ReportOptionsResponse = {
  community: { name: string; rules: { id: string; title: string; description: string | null }[] } | null;
};

/** `POST /api/v1/reports`: `duplicate` when you already have an open report about it. */
export type ReportResponse = { message: string; duplicate: boolean };

/** One person you blocked (#89), newest first in `GET /api/v1/me/blocks`. */
export type BlockedUserItem = {
  id: string;
  /** For the profile link; null for accounts that never picked one. */
  username: string | null;
  handle: string;
  name: string | null;
  image: string | null;
  blockedAt: string;
};

/** `PUT /api/v1/me/blocks/{userId}`: whether you block them now. */
export type BlockResponse = { blocked: boolean; message: string };

/** One notification (#62, #163), the same as the web's list. */
export type AppNotification = {
  id: string;
  /** REPORTS and URGENT_REPORT (#146) and COMMUNITY_DELETED (#399) go to moderators only. */
  type:
    | "REPLY"
    | "MENTION"
    | "DIRECT_MESSAGE"
    | "COMMUNITY_INVITE"
    | "COMMUNITY_EVENT"
    | "REPORTS"
    | "URGENT_REPORT"
    | "BADGE_REVOKED"
    | "MALWARE_BLOCKED"
    | "COMMUNITY_DELETED"
    | "MODERATION"
    | "COMMUNITY_ROLE";
  /**
   * One general sentence for the type, e.g. "Someone replied to you.", to show when this
   * build doesn't know the type (#444). Missing from servers older than this field.
   */
  summary?: string;
  isRead: boolean;
  createdAt: string;
  actorHandle: string | null;
  /** For "u/"; `null` when the actor has no username (#183). */
  actorUsername: string | null;
  /** The actor's profile photo, if any (#563). Missing from servers older than this field. */
  actorImage?: string | null;
  postId: string | null;
  postTitle: string | null;
  /**
   * The post was removed or deleted (#472): its id, title, comment and excerpt are null,
   * and `href` is its community. Missing from servers older than this field.
   */
  postUnavailable?: boolean;
  communityName: string | null;
  commentId: string | null;
  inviteCommunityName: string | null;
  inviteId: string | null;
  /** EXPIRED (#459): nobody answered in time, so there is nothing left to answer. */
  inviteStatus: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED" | null;
  /** Start of the reply or mention text, as Markdown. */
  excerpt: string | null;
  /** REPORTS: how many reports still wait for you there, counted when the list loads. */
  reportCount: number | null;
  /** URGENT_REPORT: the report's category key, e.g. "VIOLENCE" (see REPORT_CATEGORIES). Never who reported. */
  reportCategory: string | null;
  /** REPORTS / URGENT_REPORT: the global moderators' site-wide queue rather than `communityName`'s. */
  siteWide: boolean;
  /**
   * BADGE_REVOKED (#138): the badge's name (null once it's deleted) and the moderator's reason.
   * MALWARE_BLOCKED (#102, global moderators): `note` is the antivirus signature, the actor the uploader.
   */
  badgeName: string | null;
  note: string | null;
  /**
   * MODERATION (#537): what a moderator did to you or your content; the reason is in
   * `note`. Show it with `moderationNoticeText()`. Missing from servers older than this field.
   */
  moderation?: ModerationNotice | null;
  /** COMMUNITY_ROLE (#537): your new role or its end. Show it with `roleNoticeText()`. */
  role?: RoleNotice | null;
  /** DIRECT_MESSAGE (#59): the conversation to open. */
  conversationId: string | null;
  /**
   * What it is about, as a website path, e.g. "/messages/{id}"; the app maps it to a
   * screen (#425). Null when there is nothing to open. Missing from servers older
   * than this field.
   */
  href?: string | null;
};

/** `GET /api/v1/me/notifications`: a batch of yours, newest first, and how many are unread in total. */
export type NotificationsResponse = {
  items: AppNotification[];
  unread: number;
  /** For the next older batch (#475), null at the end. Missing from servers older than this field. */
  nextCursor?: string | null;
  /** `createdAt` of your newest one under any filter: the `upTo` for "Mark all read" (#475). Missing like `nextCursor`. */
  newest?: string | null;
};

/** `GET /api/v1/me/notifications/unread`: for the Alerts tab's badge. */
export type UnreadCountResponse = { unread: number };

/** `PUT /api/v1/invites/{id}`: the invite's status after answering. */
export type InviteResponse = { status: "ACCEPTED" | "REJECTED"; message: string };

/* ── Community settings (#271) ────────────────────────────────────────── */

export type ModeratorPermissionSet = { canManagePosts: boolean; canRestrictUsers: boolean; canManageSettings: boolean };

/** One member of the moderator team. The owner always has every permission. */
export type TeamModerator = ModeratorPermissionSet & {
  userId: string;
  username: string | null;
  image: string | null;
  isOwner: boolean;
  /** Their account is waiting for deletion (#409). Missing from older servers. */
  isLeaving?: boolean;
};

/**
 * `GET /api/v1/communities/{name}/settings`: the web's Rules and Team &
 * community tabs. Moderators only. `moderators` comes empty unless the
 * viewer can manage the team (owner or global moderator).
 */
export type CommunitySettingsResponse = {
  community: {
    id: string;
    name: string;
    ownerId: string;
    isClosed: boolean;
    /** Closed by the AreSocial team (#408), and why. Missing from older servers. */
    closedByPlatform?: boolean;
    platformCloseReason?: string | null;
  };
  permissions: {
    isGlobalModerator: boolean;
    isCommunityOwner: boolean;
    canManageSettings: boolean;
    canGovernCommunity: boolean;
    /** False for the owner of a community the AreSocial team closed (#408). Missing from older servers. */
    canReopen?: boolean;
  };
  rules: CommunityRule[];
  /** Every flair, retired ones too, in display order (#320). */
  flairs: ManagedFlair[];
  flairRequired: boolean;
  moderators: TeamModerator[];
};

/** `GET /api/v1/communities/{name}/flairs` (#320): what the composer offers once a community is picked. */
export type CommunityFlairsResponse = { flairs: FlairOption[]; required: boolean };

/* ── Search (#268) ────────────────────────────────────────────────────── */

/** Text with the matched words marked, as the web shows it in bold. */
export type HighlightSegment = { text: string; match: boolean };

export type PostSearchHit = FeedPostData & { highlight: { title: HighlightSegment[]; snippet: HighlightSegment[] | null } };

export type CommentSearchHit = {
  id: string;
  /** The comment's text with matched words marked: a snippet for long comments. */
  snippet: HighlightSegment[];
  score: number;
  createdAt: string;
  author: { username: string | null; image: string | null; badge: BadgeDisplay | null };
  post: { id: string; title: string; communityName: string };
  /** The comment inside its thread, as a web path. */
  href: string;
};

export type CommunitySearchHit = {
  id: string;
  name: string;
  description: string | null;
  isNsfw: boolean;
  memberCount: number;
  postCount: number;
  createdAt: string;
  joined: boolean;
  owned: boolean;
};

export type UserSearchHit = {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  karma: number;
  createdAt: string;
  badge: BadgeDisplay | null;
};

type SearchPage<T> = { items: T[]; total: number; page: number; pageCount: number };

/**
 * `GET /api/v1/search`: one page of the web's search results, with counts
 * for every type so the tabs can show them. `operators` are the `in:`,
 * `by:`, `type:`, `time:`, phrase and `-word` parts of the query that applied.
 */
export type SearchResponse = {
  query: string;
  sort: "relevance" | "new" | "top";
  /** At most 200 each, the last result that can be opened. */
  counts: Record<"posts" | "comments" | "communities" | "users", number>;
  /** Types with more matches than `counts` says: shown as "200+" (#389). Older servers don't send it. */
  more?: Record<"posts" | "comments" | "communities" | "users", boolean>;
  community: { name: string } | null;
  operators: SearchOperator[];
} & (
  | ({ type: "posts" } & SearchPage<PostSearchHit>)
  | ({ type: "comments" } & SearchPage<CommentSearchHit>)
  | ({ type: "communities" } & SearchPage<CommunitySearchHit>)
  | ({ type: "users" } & SearchPage<UserSearchHit>)
);

/** `GET /api/v1/search/suggestions`: the best few of each type while typing. */
export type SearchSuggestionsResponse = {
  communities: { name: string; isNsfw: boolean; memberCount: number }[];
  users: { username: string; name: string | null; image: string | null }[];
  posts: { id: string; title: HighlightSegment[]; communityName: string }[];
};

/* ── Community moderation (#270) ──────────────────────────────────────── */

/** Someone in a moderation list; `username` is `null` for accounts without one. */
export type ModPerson = { id: string; username: string | null };

/** What the viewer may do in the community, the same checks the server makes. */
export type ModerationPermissions = {
  isGlobalModerator: boolean;
  isCommunityOwner: boolean;
  isCommunityModerator: boolean;
  canManagePosts: boolean;
  canRestrictUsers: boolean;
  canManageSettings: boolean;
  canGovernCommunity: boolean;
};

export type ModerationReportStatus = "PENDING" | "RESOLVED" | "DISMISSED";

/** A report in a community's queue, as the web's Reports tab shows it. */
export type ModerationReport = {
  id: string;
  status: ModerationReportStatus;
  /** A key of REPORT_CATEGORIES, or `null` for older rule-only reports. */
  category: string | null;
  categoryDetail: string | null;
  /** Set when the AreSocial team reviews it too. */
  platformStatus: string | null;
  /** The reported user moderated or owned the community when it was filed. */
  aboutModerator: boolean;
  /** About the viewer: no actions, and the reporter stays hidden (#142). */
  aboutYou: boolean;
  customReason: string | null;
  createdAt: string;
  reporter: ModPerson | null;
  reportedUser: ModPerson | null;
  /** `isDeleted`: already gone, removed by a moderator or deleted by its author (#456). `isEvent`: as on `ModerationPost`. */
  post: { id: string; title: string; isDeleted: boolean; isEvent?: boolean } | null;
  comment: { id: string; body: string; isDeleted: boolean; post: { id: string; title: string } } | null;
  rule: { title: string } | null;
};

/** Every report in a queue by status, not only the loaded ones. `PENDING` leaves out those about the viewer, which `aboutYou` counts. */
export type ModerationReportCounts = Record<ModerationReportStatus, number> & { aboutYou: number };

/**
 * `GET …/moderation/reports?status=&cursor=` (#410): one status at a time.
 * Pending ones come urgent first, then oldest first, then those about the
 * viewer; handled ones newest first.
 */
export type ModerationReportsResponse = Page<ModerationReport> & { counts: ModerationReportCounts };

/**
 * A report in the site-wide queue (#464), as the web's /moderation shows it.
 * `status` is the community's decision, `platformStatus` the global moderators'.
 */
export type PlatformReport = Omit<ModerationReport, "platformStatus" | "post" | "comment"> & {
  platformStatus: ModerationReportStatus;
  /** Null for reports about profiles, posts on profiles and messages. */
  community: { name: string } | null;
  /** The community was deleted (#399), so its pages are gone: `post` brings its text and number of photos. */
  communityDeleted: boolean;
  post:
    | (NonNullable<ModerationReport["post"]> & {
        removalLevel: "COMMUNITY" | "PLATFORM" | null;
        community: { name: string };
        body: string | null;
        linkUrl: string | null;
        photoCount: number;
      })
    | null;
  comment:
    | (Omit<NonNullable<ModerationReport["comment"]>, "post"> & {
        removalLevel: "COMMUNITY" | "PLATFORM" | null;
        post: { id: string; title: string; community: { name: string } };
      })
    | null;
  /** A direct message. Never its text: that is opened on purpose, and each opening is logged (#59). */
  message: { id: string; createdAt: string; deletedAt: string | null; removedAt: string | null } | null;
};

/** `GET /api/v1/moderation/reports?status=&cursor=` (#464): the site-wide queue, in the same order as a community's. */
export type PlatformReportsResponse = Page<PlatformReport> & { counts: ModerationReportCounts };

export type ModerationPost = {
  id: string;
  title: string;
  status: string;
  isPinned: boolean;
  isDeleted: boolean;
  /** Who took it down, null while it's up (#454). Only in the panel's own list. */
  goneBy?: GoneBy | null;
  /** Announces an event, which is taken down with it (#411). Missing from older servers. */
  isEvent?: boolean;
  createdAt: string;
  user: ModPerson;
  /** Photos and videos; a removed post's can be viewed with `…/posts/{id}/photos`. */
  mediaCount: number;
  /** The post's flair (#320), retired or not. */
  flair: FlairOption | null;
};

/** A post in the mod tools' Posts tab (#463), with its link preview's state (#104). */
export type ModerationListedPost = Omit<ModerationPost, "goneBy"> & {
  linkUrl: string | null;
  linkPreviewHiddenByMod: boolean;
  previewHasImage: boolean;
};

/** `GET …/moderation/posts?filter=&cursor=` (#463): newest first. `pinned` counts the pinned posts, whatever the filter. */
export type ModerationPostsResponse = Page<ModerationListedPost> & { pinned: number };

/** What a moderator removed, and whether the viewer can restore it (#454). */
export type ModerationRemoval = {
  at: string;
  by: ModPerson | null;
  /** The AreSocial team's decision: only global moderators can restore it. */
  byTeam: boolean;
  /** Why the viewer can't restore it, or null when they can. */
  blocked: string | null;
};

/** `GET …/moderation/removed/posts` (#454): the latest removal first, with the text, since the post's page is gone. */
export type ModerationRemovedPost = {
  id: string;
  title: string;
  body: string | null;
  linkUrl: string | null;
  createdAt: string;
  user: ModPerson;
  mediaCount: number;
  removal: ModerationRemoval;
};

/** `GET …/moderation/removed/comments` (#454): the latest removal first. */
export type ModerationRemovedComment = {
  id: string;
  body: string;
  createdAt: string;
  user: ModPerson;
  post: { id: string; title: string };
  removal: ModerationRemoval;
};

export type ModerationComment = {
  id: string;
  body: string;
  isDeleted: boolean;
  /** As on `ModerationPost`. */
  goneBy?: GoneBy | null;
  createdAt: string;
  user: ModPerson;
  post: { id: string; title: string };
};

/** `GET …/moderation/comments?cursor=` (#463): newest first. */
export type ModerationCommentsResponse = Page<Omit<ModerationComment, "goneBy">>;

export type ModerationRestriction = {
  id: string;
  type: "MUTE" | "BAN";
  reason: string | null;
  /** Mutes only; `null` = until lifted. */
  expiresAt: string | null;
  createdAt: string;
  user: ModPerson;
  moderator: ModPerson;
};

export type ModLogEntry = {
  id: string;
  /** A ModActionType, e.g. "REMOVE_POST". */
  action: string;
  details: unknown;
  createdAt: string;
  moderator: ModPerson;
  targetUser: ModPerson | null;
  targetPost: { title: string } | null;
  targetComment: { body: string } | null;
};

/**
 * `GET /api/v1/communities/{name}/moderation`: the web's moderation panel,
 * newest first, at most 100 of each list and 200 log entries. Reports start
 * with up to 100 pending ones: urgent first, then oldest first, then those
 * about the viewer. The 30 newest handled ones follow (#410); all of them
 * are in `GET …/moderation/reports`. Lists the
 * viewer may not act on (posts without `canManagePosts`) come empty.
 */
export type ModerationPanelResponse = {
  /** `closedByPlatform`: closed by the AreSocial team (#408). Missing from older servers. */
  community: { id: string; name: string; ownerId: string; isClosed: boolean; closedByPlatform?: boolean };
  permissions: ModerationPermissions;
  /** All pending reports the viewer can act on, also those not in `reports`; without those about the viewer. */
  pendingReports: number;
  reports: ModerationReport[];
  posts: ModerationPost[];
  comments: ModerationComment[];
  restrictions: ModerationRestriction[];
  modLog: ModLogEntry[];
};

/** `GET …/moderation/posts/{id}/photos`: a removed post's photos as short-lived signed URLs. Don't cache them. */
export type HiddenPhotosResponse = {
  items: { id: string; url: string; width: number; height: number; alt: string | null }[];
  /** Photos the viewer may not see (kept as evidence). */
  withheld: number;
};

/* ── Email addresses (#274) ───────────────────────────────────────────── */

/**
 * `GET /api/v1/me/email`: the account's addresses. `email` is the contact
 * address (sign-in, resets, security emails); `universityEmail` proved
 * membership and only changes to another university address.
 */
export type EmailAddresses = {
  email: string | null;
  universityEmail: string | null;
  universityEmailVerified: boolean;
  /** A new contact address waiting for its link. */
  pendingEmail: string | null;
  /** A new university address waiting for its link. */
  pendingUniversityEmail: string | null;
  contactIsUniversity: boolean;
  /** Show the reminder: the university address is the only email and nothing is linked. */
  onlyUniversityEmail: boolean;
};

/* ── Settings (#269) ─────────────────────────────────────────────────────── */

/** GitHub or Microsoft sign-in (#165). Show `label`: an id newer than this build has a name too. */
export type SignInProvider = { id: string; label: string };

/** `GET /api/v1/me/settings`: what the app's Settings screens show. */
export type MySettingsResponse = {
  username: string | null;
  name: string | null;
  email: string | null;
  emailVerified: boolean;
  /** An email change waiting for its link to be opened. */
  pendingEmail: string | null;
  image: string | null;
  bannerImageUrl: string | null;
  createdAt: string;
  postKarma: number;
  commentKarma: number;
  hasPassword: boolean;
  /** Accounts linked for signing in (#165), each once. Missing from a server older than this. */
  linkedProviders?: SignInProvider[];
  /** "light", "dark" or "system"; saved to the account so the web and the app agree. */
  theme: "light" | "dark" | "system";
};

/** `PUT /api/v1/me/images`: the profile's images after the change. */
export type ProfileImagesResponse = { image: string | null; bannerImageUrl: string | null; message: string };

/** One "Download your data" request (#157). */
export type DataExportView = {
  status: "PENDING" | "READY" | "EXPIRED" | "FAILED";
  requestedAt: string;
  readyAt: string | null;
  expiresAt: string | null;
  sizeBytes: number | null;
  failureReason: string | null;
};

/** `GET /api/v1/me/data-export`: the newest request, and when a new one is allowed (null = now). */
export type DataExportResponse = { latest: DataExportView | null; nextRequestAt: string | null };

/** `GET /api/v1/me/data-export/download`: a short-lived link to the ZIP. Open it at once. */
export type DataExportDownloadResponse = { url: string };

/** `GET /api/v1/me/staff-verification` (#138): the web's "University staff" card. */
export type StaffVerificationResponse = {
  /** False when no staff domains are set up: only moderators assign titles. */
  enabled: boolean;
  domains: string[];
  titles: BadgeDisplay[];
  current: (BadgeDisplay & { selfVerified: boolean }) | null;
  /** A link waiting to be opened. */
  pending: { email: string; badgeId: string; expires: string } | null;
};

/** `POST /api/v1/me/staff-verification`: granted at once, or a link was emailed. */
export type StaffVerificationRequestResponse = { granted: boolean; message: string };

/** `GET /api/v1/me/push-token` (#273): whether this phone gets pushes, and which types it mutes. */
export type PushSettingsResponse = {
  registered: boolean;
  mutedTypes: PushNotificationType[];
};

/* ── Email links in the app (#272) ───────────────────────────────────── */

/** `GET /api/v1/auth/reset-password?token=`: whose password the link resets. */
export type PasswordResetLinkResponse = { email: string | null; username: string | null; minLength: number };

/** `GET /api/v1/auth/confirm-email?token=` and `/auth/verify-staff?token=` (#393): what the link would change, and for whom. */
export type EmailLinkResponse = EmailLinkDetails;

/** `POST /api/v1/auth/confirm-email`: the address now in use. */
export type ConfirmEmailResponse = { email: string; kind: "contact" | "membership"; message: string };

/** `POST /api/v1/auth/verify-staff`: the staff title now shown. */
export type StaffConfirmedResponse = { title: string; message: string };

/* ── Direct messages (#59) ───────────────────────────────────────────────── */

/** The other person in a conversation. `deleted`: their account is being or was deleted. */
export type MessagePerson = {
  id: string;
  /** For "u/"; null when they have no username, or once deleted. */
  username: string | null;
  /** How they are shown ("ada", or "Deleted account"). */
  handle: string;
  name: string | null;
  image: string | null;
  badge: BadgeDisplay | null;
  deleted: boolean;
};

/**
 * One message. `deleted` (by its sender) and `removed` (by a moderator)
 * come without their text and show as "Message deleted" / "Message removed".
 */
export type DirectMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  body: string | null;
  createdAt: string;
  state: "visible" | "deleted" | "removed";
  /** Your own messages only (#369): the key it was sent with, to match it to a waiting bubble. */
  clientKey?: string;
};

/** Whether you can send to someone. `reason` is shown with the disabled Message button. */
export type MessageEligibility = {
  allowed: boolean;
  reason: string | null;
  /** The conversation you already have with them, if any. */
  conversationId: string | null;
};

/** One row of the inbox. */
export type ConversationSummary = {
  id: string;
  other: MessagePerson;
  lastMessage: DirectMessage | null;
  lastMessageAt: string;
  /** Unread messages from the other person. */
  unread: number;
};

/** `GET /api/v1/conversations?cursor=`: newest first. */
export type InboxResponse = { conversations: ConversationSummary[]; nextCursor: string | null };

/**
 * `GET /api/v1/conversations/{id}?cursor=`: a page of messages, oldest first.
 * `nextCursor` loads the page of older messages before these.
 */
export type ConversationResponse = {
  id: string;
  other: MessagePerson;
  messages: DirectMessage[];
  nextCursor: string | null;
  canSend: MessageEligibility;
};

/** `POST /api/v1/messages` and `POST /api/v1/conversations/{id}/messages`. */
export type SendMessageResponse = { message: DirectMessage };

/** Unread conversations and notifications, for the header badges. */
export type UnreadCounts = { messages: number; notifications: number };

/** `GET`/`PUT /api/v1/me/messaging`. */
export type MessagingSettingsResponse = { whoCanMessage: WhoCanMessage };

/** `GET/PUT /api/v1/me/profile-privacy` (#317): Settings → Privacy → Profile visibility. */
export type ProfilePrivacyResponse = ProfilePrivacy;

/** Reported message with the messages around it, for global moderators. */
export type ReportedMessageContext = {
  reportId: string;
  messageId: string;
  participants: MessagePerson[];
  /** Oldest first; deleted and removed messages keep their text here. */
  messages: (DirectMessage & { text: string | null })[];
};

/**
 * Events on the live stream (`GET /api/stream`, `GET /api/v1/stream`), sent
 * as server-sent events named after `type`. The server sends only when
 * something changes, plus a comment line every 25 s to keep the connection open.
 */
export type StreamEvent =
  | { type: "message"; message: DirectMessage }
  | { type: "message-deleted"; conversationId: string; messageId: string; state: "deleted" | "removed" }
  | { type: "read"; conversationId: string }
  | { type: "unread"; counts: UnreadCounts };


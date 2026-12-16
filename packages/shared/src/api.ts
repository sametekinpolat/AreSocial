import type { ServiceErrorCode } from "./result";
import type { BadgeDisplay } from "./badges";
import type { FeedPostData, LinkPreview } from "./posts";
import type { SearchOperator } from "./search-syntax";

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
  | "ACCOUNT_DELETION_PENDING";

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

/** `status` leaves room for a second step such as two-factor authentication (#37). */
export type MobileLoginResponse = { status: "signed_in"; user: MobileUser; onboarding: Onboarding } & MobileTokens;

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
  };
  onboarding: Onboarding;
  /** Set while the account waits for deletion (#144): show only the cancel screen. */
  deletion: AccountDeletionStatus | null;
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
  };
  moderators: CommunityModerator[];
  /** The next upcoming events, soonest first. */
  events: CommunityEvent[];
  /** The viewer's place in the community; all `false` for guests. */
  viewer: {
    isMember: boolean;
    canManageSettings: boolean;
    canManagePosts: boolean;
    hasModerationAccess: boolean;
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
export type VerificationSentResponse = { email: string; emailSent: boolean };

/** `GET /api/v1/auth/username-available?username=` */
export type UsernameAvailability =
  | { status: "available" | "taken"; username: string }
  | { status: "invalid"; message: string };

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

/** `POST /api/v1/communities`: the new community's name, as stored. */
export type CreateCommunityResponse = { name: string };

/** `PUT /api/v1/communities/{name}/membership`. */
export type MembershipResponse = { isMember: boolean; memberCount: number };

/** `POST /api/v1/communities/{name}/events`: the event and its pinned announcement post. */
export type CreateEventResponse = { eventId: string; postId: string };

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
  stats: { posts: number; comments: number; communities: number };
  communities: ProfileCommunity[];
  moderates: { name: string; role: "owner" | "moderator" }[];
  /** Staff title, global moderator and team badges, in display order (#138). */
  badges: BadgeDisplay[];
};

/** `PATCH /api/v1/me/profile`: your profile after the change. */
export type UpdateProfileResponse = { user: { id: string; username: string | null; name: string | null } };

/** What a report is about (#163). */
export type ReportTargetKind = "post" | "comment" | "user";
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
  /** REPORTS and URGENT_REPORT go to moderators only (#146). */
  type:
    | "REPLY"
    | "MENTION"
    | "DIRECT_MESSAGE"
    | "COMMUNITY_INVITE"
    | "COMMUNITY_EVENT"
    | "REPORTS"
    | "URGENT_REPORT"
    | "BADGE_REVOKED";
  isRead: boolean;
  createdAt: string;
  actorHandle: string | null;
  /** For "u/"; `null` when the actor has no username (#183). */
  actorUsername: string | null;
  postId: string | null;
  postTitle: string | null;
  communityName: string | null;
  commentId: string | null;
  inviteCommunityName: string | null;
  inviteId: string | null;
  inviteStatus: "PENDING" | "ACCEPTED" | "REJECTED" | null;
  /** Start of the reply or mention text, as Markdown. */
  excerpt: string | null;
  /** REPORTS: how many reports still wait for you there, counted when the list loads. */
  reportCount: number | null;
  /** URGENT_REPORT: the report's category key, e.g. "VIOLENCE" (see REPORT_CATEGORIES). Never who reported. */
  reportCategory: string | null;
  /** REPORTS / URGENT_REPORT: the global moderators' site-wide queue rather than `communityName`'s. */
  siteWide: boolean;
  /** BADGE_REVOKED (#138): the badge's name (null once it's deleted) and the moderator's reason. */
  badgeName: string | null;
  note: string | null;
};

/** `GET /api/v1/me/notifications`: your latest 50, newest first, and how many are unread. */
export type NotificationsResponse = { items: AppNotification[]; unread: number };

/** `GET /api/v1/me/notifications/unread`: for the Alerts tab's badge. */
export type UnreadCountResponse = { unread: number };

/** `PUT /api/v1/invites/{id}`: the invite's status after answering. */
export type InviteResponse = { status: "ACCEPTED" | "REJECTED"; message: string };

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
  counts: Record<"posts" | "comments" | "communities" | "users", number>;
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

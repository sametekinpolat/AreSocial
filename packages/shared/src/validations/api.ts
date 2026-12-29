import { z } from "zod";
import { ClientKeySchema } from "../client-key";
import { COMMUNITY_LIMITS, RULE_LIMITS, RuleDescriptionSchema, RuleTitleSchema } from "./community";
import { AUTH_LIMITS } from "./auth";
import { normalizeSearchText } from "./search";
import { ModReasonSchema, MUTE_LIMITS } from "../moderation";
import { COMMENT_SORTS } from "../comments";

/** Limits of the HTTP API (`/api/v1`). */
export const API_LIMITS = {
  /** Longest cursor the API accepts; real ones are far shorter. */
  cursorMax: 256,
} as const;

export const COMMUNITY_POST_SORTS = ["new", "top", "controversial"] as const;
export type CommunityPostSort = (typeof COMMUNITY_POST_SORTS)[number];

const cursor = z
  .string()
  .max(API_LIMITS.cursorMax, "That page link is not valid.")
  .regex(/^[A-Za-z0-9_-]+$/, "That page link is not valid.")
  .optional();

/** `?cursor=` of any paginated list. */
export const PageQuerySchema = z.object({ cursor });

/** The home feed's tabs (#420): newest, most upvoted lately, and upcoming events. */
export const HOME_FEED_SORTS = ["new", "top", "events"] as const;
export type HomeFeedSort = (typeof HOME_FEED_SORTS)[number];

/** `GET /api/v1/feed?sort=&cursor=` (#420). Apps from before it send no sort. */
export const HomeFeedQuerySchema = z.object({
  sort: z.enum(HOME_FEED_SORTS).default("new"),
  cursor,
});

/** `GET /api/v1/communities/{name}/posts?sort=&cursor=&flair=` (`flair`: a flair id, #320). */
export const CommunityPostsQuerySchema = z.object({
  sort: z.enum(COMMUNITY_POST_SORTS).default("new"),
  cursor,
  flair: z.uuid({ error: "That flair doesn't exist." }).optional(),
});

export const COMMUNITY_DIRECTORY_SORTS = ["new", "popular"] as const;
export type CommunityDirectorySort = (typeof COMMUNITY_DIRECTORY_SORTS)[number];

/**
 * `GET /api/v1/communities?sort=&cursor=` (#207): newest or most members first, a page at a time.
 * With `q` it searches every community instead (#421), best match first.
 * `joined=true`: every community you're in, on one page (#426).
 */
export const CommunitiesQuerySchema = z.object({
  sort: z.enum(COMMUNITY_DIRECTORY_SORTS).default("new"),
  cursor,
  q: z.string().transform(normalizeSearchText).optional(),
  joined: z.stringbool().optional(),
});

/** `{id}` of `/api/v1/posts/{id}`. Anything that isn't a post id is a 404. */
export const PostParamsSchema = z.object({ id: z.uuid() });

/** `{name}` of `/api/v1/communities/{name}`. */
export const CommunityParamsSchema = z.object({
  name: z.string().min(COMMUNITY_LIMITS.nameMin).max(COMMUNITY_LIMITS.nameMax).regex(COMMUNITY_LIMITS.namePattern),
});

/**
 * Body of `PUT /api/v1/posts/{id}/vote` (#176). Sets the vote rather than
 * toggling it, so a retried request can't undo it: 1 up, -1 down, 0 none.
 */
export const VoteBodySchema = z.object({
  value: z.union([z.literal(1), z.literal(-1), z.literal(0)], { error: "Vote with 1, -1 or 0." }),
});
export type VoteBody = z.infer<typeof VoteBodySchema>;

/** `{id}` of `/api/v1/comments/{id}` (#178). */
export const CommentParamsSchema = z.object({ id: z.uuid() });

/** The comment a link asks for with `?comment=` (#419); `null` for anything that can't be one. */
export const linkedCommentId = (value: unknown): string | null => CommentParamsSchema.safeParse({ id: value }).data?.id ?? null;

/** `GET /api/v1/posts/{id}/comments?sort=&cursor=` (#205): top-level comments a page at a time. */
export const CommentsQuerySchema = z.object({
  sort: z.enum(COMMENT_SORTS).default("best"),
  cursor,
});

/** `GET /api/v1/comments/{id}/replies?after=` (#205): the replies after the reply `after`. */
export const RepliesQuerySchema = z.object({ after: z.uuid({ error: "That page link is not valid." }).optional() });

/**
 * Body of `POST /api/v1/posts/{id}/comments` (#178). `content` (the editor's
 * document, #156) or a Markdown `body` is checked by the comment rules
 * (`CommentBodySchema`) so the message matches the web.
 */
export const CreateCommentBodySchema = z.object({
  content: z.unknown().optional(),
  body: z.unknown().optional(),
  parentCommentId: z.uuid({ error: "That comment doesn't exist." }).optional(),
  clientKey: ClientKeySchema,
});

/** Body of `PATCH /api/v1/comments/{id}` (#178), like `CreateCommentBodySchema`. */
export const EditCommentBodySchema = z.object({ content: z.unknown().optional(), body: z.unknown().optional() });

/** Body of `PUT /api/v1/comments/{id}/save` (#178): sets, never toggles. */
export const SaveBodySchema = z.object({ saved: z.boolean({ error: "Send saved: true or false." }) });

/** Any JSON object; the service validates the fields itself. */
export const JsonObjectSchema = z.record(z.string(), z.unknown());

/** `{id}` of `/api/v1/media/uploads/{id}/complete` (#180). */
export const UploadParamsSchema = z.object({ id: z.uuid() });

/**
 * `GET /api/v1/media/uploads?ids=a,b` (#180): one status check for every
 * photo in the composer. The media rules check the ids themselves.
 */
export const UploadStatusQuerySchema = z.object({
  ids: z
    .string({ error: "Send the upload ids as ids=a,b." })
    .transform((v) => v.split(",").map((id) => id.trim()).filter(Boolean)),
});

/** Body of `POST /api/v1/link-previews` (#180). The link rules check `url`. */
export const LinkPreviewBodySchema = z.object({ url: z.unknown() });

/** `{id}` of `/api/v1/link-previews/{id}` (#180). */
export const LinkPreviewParamsSchema = z.object({ id: z.uuid() });

/** `GET /api/v1/auth/username-available?username=` */
export const UsernameQuerySchema = z.object({
  username: z.string().trim().min(1, "Enter a username.").max(AUTH_LIMITS.usernameMax * 2, "That username is too long."),
});

/* ── Communities and events ───────────────────────────────────────────── */

/** Body of `PUT /api/v1/communities/{name}/membership`: sets, never toggles. */
export const MembershipBodySchema = z.object({ member: z.boolean({ error: "Send member: true or false." }) });

/** Body of `POST /api/v1/communities/{name}/invites`. */
export const InviteBodySchema = z.object({
  username: z.string({ error: "Enter a username." }).trim().min(1, "Enter a username.").max(AUTH_LIMITS.usernameMax * 2, "That username is too long."),
});

/** `{id}` of `/api/v1/events/{id}`. */
export const EventParamsSchema = z.object({ id: z.uuid() });

/** Body of `PUT /api/v1/events/{id}/rsvp`: sets, never toggles. */
export const RsvpBodySchema = z.object({ going: z.boolean({ error: "Send going: true or false." }) });

/**
 * `{username}` of `/api/v1/users/{username}` (#163). Loose on purpose: older
 * accounts may hold names that break today's rules (#140) and must still
 * open. Anything that matches no one is a 404.
 */
export const UserParamsSchema = z.object({
  username: z.string().trim().min(1).max(AUTH_LIMITS.usernameMax * 2),
});

/** What a report is about (#163): a post, a comment or a user, by id. */
export const ReportTargetSchema = z.object({
  kind: z.enum(["post", "comment", "user", "message"], { error: "Send kind: post, comment, user or message." }),
  id: z.uuid({ error: "That doesn't exist." }),
});

/** `GET /api/v1/reports/options?kind=&id=`: what the report form can offer. */
export const ReportOptionsQuerySchema = ReportTargetSchema;

/**
 * Body of `POST /api/v1/reports`: the target plus the report itself. The
 * report's fields are checked by the service with `ReportInputSchema`, so
 * both apps get the same messages.
 */
export const ReportBodySchema = ReportTargetSchema.extend({
  category: z.string({ error: "Pick what's wrong." }),
  ruleId: z.string().nullish(),
  detail: z.string().nullish(),
  note: z.string().nullish(),
});

/** `{userId}` of `/api/v1/me/blocks/{userId}`. */
export const BlockParamsSchema = z.object({ userId: z.uuid({ error: "That user doesn't exist." }) });

/** Body of `PUT /api/v1/me/blocks/{userId}`: sets, never toggles. */
export const BlockBodySchema = z.object({ blocked: z.boolean({ error: "Send blocked: true or false." }) });

/** `{id}` of `/api/v1/me/notifications/{id}/read`. */
export const NotificationParamsSchema = z.object({ id: z.uuid() });

/** The filters of the notifications list (#475). */
export const NOTIFICATION_FILTERS = ["all", "unread", "replies", "invites", "events"] as const;
export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

/**
 * `GET /api/v1/me/notifications?filter=&cursor=&since=` (#475). `since`, the `createdAt` of the
 * oldest one shown, loads a list again as far as it was loaded. Apps from before it send nothing.
 */
export const NotificationsQuerySchema = z.object({
  filter: z.enum(NOTIFICATION_FILTERS).default("all"),
  cursor,
  since: z.iso.datetime().optional(),
});
export type NotificationsQuery = z.input<typeof NotificationsQuerySchema>;

/** `?upTo=` of `read-all` (#380): the `createdAt` of the newest notification shown. */
export const ReadAllQuerySchema = z.object({ upTo: z.iso.datetime().optional() });

/** `{id}` of `/api/v1/invites/{id}`. */
export const InviteParamsSchema = z.object({ id: z.uuid() });

/** Body of `PUT /api/v1/invites/{id}`: accept (join) or decline. */
export const InviteAnswerBodySchema = z.object({ accept: z.boolean({ error: "Send accept: true or false." }) });

/* ── Community settings (#271) ───────────────────────────────────────── */

/** `{name}/{id}` of `/api/v1/communities/{name}/rules/{id}`. */
export const CommunityRuleParamsSchema = CommunityParamsSchema.extend({
  id: z.uuid({ error: "That rule doesn't exist." }),
});

/** `{name}/{userId}` of `/api/v1/communities/{name}/moderators/{userId}`. */
export const CommunityModeratorParamsSchema = CommunityParamsSchema.extend({
  userId: z.uuid({ error: "That moderator doesn't exist." }),
});

/** Body of `POST` and `PATCH /api/v1/communities/{name}/rules[/{id}]`, the web's rule form. */
export const RuleBodySchema = z.object({
  title: RuleTitleSchema,
  description: RuleDescriptionSchema.nullish(),
});

/** `{name}/{id}` of `/api/v1/communities/{name}/flairs/{id}` (#320). */
export const CommunityFlairParamsSchema = CommunityParamsSchema.extend({
  id: z.uuid({ error: "That flair doesn't exist." }),
});

/** Body of `PUT /api/v1/communities/{name}/rules/order`: every rule id, first rule first. */
export const RuleOrderBodySchema = z.object({
  ids: z
    .array(z.uuid({ error: "That rule doesn't exist." }), { error: "Send the rule ids in order." })
    .max(RULE_LIMITS.orderMax, `Only up to ${RULE_LIMITS.orderMax} rules can be reordered.`),
});

/** What a moderator may do: manage posts, mute and ban, edit rules. */
export const ModeratorPermissionsSchema = z.object(
  {
    canManagePosts: z.boolean(),
    canRestrictUsers: z.boolean(),
    canManageSettings: z.boolean(),
  },
  { error: "Send the moderator's permissions." }
);

/** Only the permissions to change (#367); app builds before that send all three. */
export const ModeratorPermissionsPatchSchema = ModeratorPermissionsSchema.partial().refine(
  (permissions) => Object.values(permissions).some((value) => value !== undefined),
  { error: "Send the moderator's permissions." }
);

/** Body of `POST /api/v1/communities/{name}/moderators`: add a member to the team. */
export const AddModeratorBodySchema = z.object({
  username: z.string({ error: "Enter a username." }).trim().min(1, "Enter a username.").max(64, "Enter a username."),
  permissions: ModeratorPermissionsSchema,
});

/** Body of `PATCH /api/v1/communities/{name}/moderators/{userId}`. */
export const ModeratorPermissionsBodySchema = z.object({ permissions: ModeratorPermissionsPatchSchema });

/** Body of `PUT /api/v1/communities/{name}/status`: close (global moderators need a reason, #408) or reopen. */
export const CommunityStatusBodySchema = z.object({
  closed: z.boolean({ error: "Send closed: true or false." }),
  reason: ModReasonSchema,
});

/** Body of `POST /api/v1/communities/{name}/transfer`: the new owner, who must be a member. */
export const TransferBodySchema = z.object({
  username: z.string({ error: "Enter a username." }).trim().min(1, "Enter a username.").max(64, "Enter a username."),
});

/** Body of `DELETE /api/v1/communities/{name}`: the community's name typed again, as the web asks. */
export const DeleteCommunityBodySchema = z.object({
  confirmName: z.string({ error: "Type the community's name to confirm." }),
});

/** `DELETE /api/v1/me/sessions/{kind}/{id}` (#266): a browser or a phone. */
export const SessionParamsSchema = z.object({
  kind: z.enum(["web", "mobile"], { error: "That device isn't signed in." }),
  id: z.uuid({ error: "That device isn't signed in." }),
});

/* ── Community moderation (#270) ─────────────────────────────────────── */

/** `{name}/{id}` of `/api/v1/communities/{name}/moderation/{reports|posts|comments|restrictions}/{id}`. */
export const ModerationItemParamsSchema = CommunityParamsSchema.extend({
  id: z.uuid({ error: "That doesn't exist." }),
});

export const REPORT_STATUSES = ["PENDING", "RESOLVED", "DISMISSED"] as const;

/** `GET /api/v1/communities/{name}/moderation/reports?status=&cursor=` (#410): a queue's reports of one status, a page at a time. */
export const ModerationReportsQuerySchema = z.object({
  status: z.enum(REPORT_STATUSES, { error: "Pick pending, resolved or dismissed reports." }).default("PENDING"),
  cursor,
});

export const REPORT_USER_ACTIONS = ["none", "mute_1d", "mute_2d", "mute_7d", "ban"] as const;
export type ReportUserActionKey = (typeof REPORT_USER_ACTIONS)[number];
export const ReportUserActionSchema = z.enum(REPORT_USER_ACTIONS, { error: "Pick an action." });

/**
 * Body of `POST /api/v1/communities/{name}/moderation/reports/{id}`: dismiss
 * it, or resolve it with an action against the reported user, like the web's
 * Resolve and Dismiss. Resolving removes the reported post or comment.
 */
export const ReportDecisionBodySchema = z.discriminatedUnion(
  "decision",
  [
    z.object({ decision: z.literal("dismiss") }),
    z.object({
      decision: z.literal("resolve"),
      action: ReportUserActionSchema.default("none"),
      reason: ModReasonSchema,
    }),
  ],
  { error: "Send decision: resolve or dismiss." }
);

/** `{id}` of `/api/v1/moderation/reports/{id}` and `…/messages` (#464). */
export const PlatformReportParamsSchema = ModerationItemParamsSchema.pick({ id: true });

/**
 * Body of `POST /api/v1/moderation/reports/{id}` (#464): a global moderator's
 * decision. `remove` also takes the post, comment or message down and needs a reason.
 */
export const PlatformDecisionBodySchema = z.discriminatedUnion(
  "decision",
  [
    z.object({ decision: z.literal("dismiss") }),
    z.object({ decision: z.literal("resolve") }),
    z.object({ decision: z.literal("remove"), reason: ModReasonSchema }),
  ],
  { error: "Send decision: remove, resolve or dismiss." }
);
export type PlatformDecisionInput = z.input<typeof PlatformDecisionBodySchema>;

/** Body of `POST …/moderation/posts/{id}/remove` and `…/comments/{id}/remove`. */
export const RemovalBodySchema = z.object({ reason: ModReasonSchema });

export const MODERATION_POST_FILTERS = ["all", "pinned"] as const;
export type ModerationPostFilter = (typeof MODERATION_POST_FILTERS)[number];

/** `GET …/moderation/posts?filter=&cursor=` (#463). What moderators removed has its own list, below. */
export const ModerationPostsQuerySchema = z.object({
  filter: z.enum(MODERATION_POST_FILTERS, { error: "Pick all or pinned posts." }).default("all"),
  cursor,
});

/** `GET …/moderation/comments?cursor=` (#463). */
export const ModerationCommentsQuerySchema = z.object({ cursor });

/** `GET …/moderation/removed/posts?cursor=` and `…/removed/comments` (#454). */
export const ModerationRemovedQuerySchema = z.object({ cursor });

/** Body of `POST …/moderation/posts/{id}/restore` and `…/comments/{id}/restore` (#454). */
export const RestoreBodySchema = z.object({ reason: ModReasonSchema });

/** Body of `PUT …/moderation/posts/{id}/pin`: sets, never toggles. */
export const PinBodySchema = z.object({ pinned: z.boolean({ error: "Send pinned: true or false." }) });

/** Body of `PUT …/moderation/posts/{id}/link-preview` (#104). */
export const LinkPreviewHiddenBodySchema = z.object({ hidden: z.boolean({ error: "Send hidden: true or false." }) });

/**
 * Body of `POST /api/v1/communities/{name}/moderation/restrictions`: mute
 * (for `days`, or until lifted without it) or ban someone by username.
 */
export const RestrictionBodySchema = z.object({
  username: z.string({ error: "Enter a username." }).trim().min(1, "Enter a username.").max(64, "Enter a username."),
  type: z.enum(["MUTE", "BAN"], { error: "Send type: MUTE or BAN." }),
  reason: ModReasonSchema,
  days: z.number().int().min(MUTE_LIMITS.daysMin, "Mute for at least a day.").max(MUTE_LIMITS.daysMax, "Mute for at most a year.").optional(),
});

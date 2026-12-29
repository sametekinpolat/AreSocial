import { MediaStatus, Prisma, type RemovalLevel } from "@/generated/prisma/client";
import { isFail, requirePermission } from "@/lib/moderation/guard";
import type { ModerationContext } from "@/lib/moderation/permissions";
import { decodeCursor, encodeCursor } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { removesContentWhere } from "@/lib/queries/account-visibility";
import { activePinWhere, visiblePostWhere } from "@/lib/queries/post-card";
import { INVALID_CURSOR, seesRemovals } from "@/lib/services/removed-content";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import type { ModerationCommentsResponse, ModerationPostsResponse } from "@aresocial/shared/api";
import type { GoneBy } from "@aresocial/shared/moderation";
import type { ModerationPostFilter } from "@aresocial/shared/validations/api";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";

/**
 * The posts and comments of a community, for the mod tools' Posts and Comments
 * tabs (#463). What moderators removed also has its own lists, in
 * removed-content.ts.
 */

const postSelect = {
  id: true,
  title: true,
  status: true,
  isPinned: true,
  isDeleted: true,
  createdAt: true,
  linkUrl: true,
  linkPreviewHiddenByMod: true,
  linkPreview: { select: { imageVariants: true } },
  flair: { select: { id: true, name: true, colorHex: true } },
  event: { select: { id: true } },
  user: { select: { id: true, username: true } },
} satisfies Prisma.PostSelect;

const commentSelect = {
  id: true,
  body: true,
  isDeleted: true,
  createdAt: true,
  user: { select: { id: true, username: true } },
  post: { select: { id: true, title: true } },
} satisfies Prisma.CommentSelect;

/** The rows as both clients get them, with each post's number of photos. */
async function toPosts<T extends Prisma.PostGetPayload<{ select: typeof postSelect }>>(rows: T[]) {
  // Counted for the listed posts only (#387).
  const media = rows.length === 0 ? [] : await prisma.media.groupBy({
    by: ["postId"],
    where: { postId: { in: rows.map((p) => p.id) }, status: MediaStatus.READY },
    _count: { _all: true },
  });
  const mediaCounts = new Map(media.map((m) => [m.postId, m._count._all]));
  return rows.map(({ linkPreview, event, ...p }) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    status: p.status as string,
    isEvent: event !== null,
    mediaCount: mediaCounts.get(p.id) ?? 0,
    previewHasImage: !!linkPreview?.imageVariants,
  }));
}

// ─── A page at a time ────────────────────────────────────────────────────────

/** What is up, and what moderators removed and the viewer may still see (#454). Never what its author took down. */
const listedWhere = (viewer: { isGlobalModerator: boolean }) =>
  ({
    OR: [
      { isDeleted: false, NOT: { user: removesContentWhere } },
      { removalLevel: { not: null }, ...seesRemovals(viewer) },
    ],
  }) satisfies Prisma.PostWhereInput & Prisma.CommentWhereInput;

/** The pins that count towards the limit. In a deleted community (#399) they are listed too. */
const pinnedWhere = () =>
  ({ ...visiblePostWhere, NOT: { user: removesContentWhere }, ...activePinWhere() }) satisfies Prisma.PostWhereInput;

const newestFirst = [{ createdAt: "desc" as const }, { id: "desc" as const }];

/** Where a page starts, or "invalid" for another list's cursor. */
function pageStart(cursor: string | null | undefined, scope: string) {
  const after = decodeCursor(cursor, scope, "date");
  if (after === "invalid") return after;
  return after ? { OR: [{ createdAt: { lt: after.value } }, { createdAt: after.value, id: { lt: after.id } }] } : {};
}

/** The page of `rows`, which were read with one more than fits. */
function toPage<T extends { id: string; createdAt: Date }>(rows: T[], scope: string) {
  const items = rows.slice(0, REPORT_LIMITS.contentPageSize);
  const last = rows.length > items.length ? items.at(-1) : undefined;
  return { items, nextCursor: last ? encodeCursor({ scope, value: last.createdAt.toISOString(), id: last.id }) : null };
}

const pageArgs = { orderBy: newestFirst, take: REPORT_LIMITS.contentPageSize + 1 };

/** The community's posts, or its pinned ones, newest first. Needs "manage posts", checked on every page. */
export async function getModeratedPosts(
  userId: string,
  communityId: string,
  { filter, cursor }: { filter: ModerationPostFilter; cursor?: string | null }
): Promise<ServiceResult<ModerationPostsResponse>> {
  const ctx = await requirePermission(userId, communityId, "canManagePosts");
  if (isFail(ctx)) return ctx;
  const scope = `mod-posts:${filter}:${communityId}`;
  const start = pageStart(cursor, scope);
  if (start === "invalid") return fail("INVALID", INVALID_CURSOR);

  const [rows, pinned] = await Promise.all([
    prisma.post.findMany({
      ...pageArgs,
      where: { communityId, AND: [filter === "pinned" ? pinnedWhere() : listedWhere(ctx), start] },
      select: postSelect,
    }),
    prisma.post.count({ where: { communityId, ...pinnedWhere() } }),
  ]);
  const page = toPage(rows, scope);
  return ok("", { ...page, items: await toPosts(page.items), pinned });
}

/** The community's comments, newest first. Needs "manage posts", checked on every page. */
export async function getModeratedComments(
  userId: string,
  communityId: string,
  cursor?: string | null
): Promise<ServiceResult<ModerationCommentsResponse>> {
  const ctx = await requirePermission(userId, communityId, "canManagePosts");
  if (isFail(ctx)) return ctx;
  const scope = `mod-comments:${communityId}`;
  const start = pageStart(cursor, scope);
  if (start === "invalid") return fail("INVALID", INVALID_CURSOR);

  const page = toPage(
    await prisma.comment.findMany({
      ...pageArgs,
      where: { post: { communityId }, AND: [listedWhere(ctx), start] },
      select: commentSelect,
    }),
    scope
  );
  return ok("", { ...page, items: page.items.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })) });
}

// ─── The panel's own lists ───────────────────────────────────────────────────

const PANEL_LIMIT = 100;

/** Who took a post or comment down (#454). */
const goneBy = (item: { isDeleted: boolean; removalLevel: RemovalLevel | null; removedByMod?: boolean }): GoneBy | null =>
  !item.isDeleted ? null : item.removalLevel ? "MODERATOR" : item.removedByMod ? "UNKNOWN" : "AUTHOR";

/**
 * The newest posts and comments, for installed apps without pages. Empty
 * without "manage posts" (#470). Callers check `ctx.hasAnyAccess` first.
 */
export async function getPanelContent(communityId: string, viewer: Pick<ModerationContext, "canManagePosts" | "isGlobalModerator">) {
  if (!viewer.canManagePosts) return { posts: [], comments: [] };
  const newest = { orderBy: { createdAt: "desc" as const }, take: PANEL_LIMIT };
  const [posts, comments] = await Promise.all([
    prisma.post
      .findMany({ ...newest, where: { communityId, ...seesRemovals(viewer) }, select: { ...postSelect, removalLevel: true } })
      .then(toPosts),
    prisma.comment.findMany({
      ...newest,
      where: { post: { communityId }, ...seesRemovals(viewer) },
      select: { ...commentSelect, removalLevel: true, removedByMod: true },
    }),
  ]);
  return {
    posts: posts.map(({ removalLevel, ...p }) => ({ ...p, goneBy: goneBy({ ...p, removalLevel }) })),
    comments: comments.map(({ removalLevel, removedByMod, ...c }) => ({
      ...c,
      createdAt: c.createdAt.toISOString(),
      goneBy: goneBy({ ...c, removalLevel, removedByMod }),
    })),
  };
}

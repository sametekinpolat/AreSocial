import { Prisma } from "@/generated/prisma/client";

// How an account waiting for deletion (#144) shows to everyone else. The
// rows aren't changed when deletion is requested: reads use these helpers,
// so cancelling puts everything back exactly as it was.
//
// - The account itself: left out of user search, quick search, moderator
//   lists and invites; its profile says "This account is being deleted".
// - Its posts and comments, kept: shown with the author as [deleted], with
//   no avatar or profile link.
// - Its posts and comments, removed ("Also remove my posts and comments"):
//   posts are hidden like deleted ones; comments show as [removed] so the
//   replies under them keep their place.

/** The author shown on content of an account waiting for deletion. */
export const DELETED_AUTHOR = "[deleted]";

/** Accounts anyone may find, list, link to or invite: not waiting for deletion. */
export const listedUserWhere = { deletionScheduledAt: null } satisfies Prisma.UserWhereInput;

/** Accounts waiting for deletion whose posts and comments are removed with them. */
export const removesContentWhere = {
  deletionScheduledAt: { not: null },
  deletionRemovesContent: true,
} satisfies Prisma.UserWhereInput;

/** Select these on a content author to tell `authorState` apart. */
export const authorStateSelect = { deletionScheduledAt: true, deletionRemovesContent: true } as const;

export type AuthorStateFields = { deletionScheduledAt: Date | null; deletionRemovesContent: boolean };

/**
 * `listed`: a normal account. `hidden`: waiting for deletion, content kept
 * under [deleted]. `removed`: waiting for deletion, content removed.
 */
export function authorState(user: AuthorStateFields): "listed" | "hidden" | "removed" {
  if (!user.deletionScheduledAt) return "listed";
  return user.deletionRemovesContent ? "removed" : "hidden";
}

/** SQL: the content by the user in `userColumn` isn't removed with their account. */
export function contentKeptSql(userColumn: Prisma.Sql) {
  return Prisma.sql`NOT EXISTS (
    SELECT 1 FROM "User" du
    WHERE du.id = ${userColumn} AND du."deletionScheduledAt" IS NOT NULL AND du."deletionRemovesContent"
  )`;
}

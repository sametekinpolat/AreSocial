import type { Page } from "@aresocial/shared/api";
import type { CommentData, CommentThread } from "@aresocial/shared/comments";
import type { Dated } from "@/lib/dated";

// Shared with the mobile app (#178).
export * from "@aresocial/shared/comments";

/** A page of comments as the web's pages and actions send it (#379). */
export type DatedCommentsPage = Page<CommentData & Dated>;
/** The conversation around a linked comment (#419), dated like a page. */
export type DatedCommentThread = Pick<CommentThread, "path"> & { items: (CommentData & Dated)[] };

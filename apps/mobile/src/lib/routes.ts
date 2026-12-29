import type { Href } from "expo-router";

/** A post's screen; with `commentId`, that comment's conversation comes first (#419). */
export const postRoute = (id: string, commentId?: string) =>
  ({ pathname: "/posts/[id]", params: commentId ? { id, comment: commentId } : { id } }) satisfies Href;

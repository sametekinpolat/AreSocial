"use client";

import { useState, useTransition } from "react";
import { loadCommentsAction, loadRepliesAction } from "@/actions/comments";
import { callAction } from "@/lib/call-action";
import { toast } from "@/components/ui/toast";
import {
  addCommentsPage,
  addReplies,
  addSentComment,
  commentList,
  mergeComments,
  patchComment,
  repliesAfter,
  type CommentData,
  type CommentList,
  type CommentSort,
  type DatedCommentsPage,
} from "@/lib/comments";

/**
 * The comments loaded on a post page (#205). Starts from the server's first
 * page; sorting reloads it, "Load more comments" and "Show more replies" add
 * to it. When the server sends the page again (after a change), its copies
 * of the comments replace the ones here.
 */
export function useCommentList(postId: string, initial: DatedCommentsPage) {
  const [list, setList] = useState<CommentList>(() => commentList(initial));
  const [sort, setSortState] = useState<CommentSort>("best");
  const [seen, setSeen] = useState(initial);
  const [isLoading, startTransition] = useTransition();
  const [loadingReplies, setLoadingReplies] = useState<string | null>(null);

  // A fresh first page from the server (router refresh): newer copies win.
  if (seen !== initial) {
    setSeen(initial);
    setList((l) => ({ ...l, items: mergeComments(l.items, initial.items) }));
  }

  function setSort(next: CommentSort) {
    if (next === sort) return;
    const previous = sort;
    setSortState(next);
    startTransition(async () => {
      const result = await callAction(() => loadCommentsAction(postId, next));
      if ("error" in result) {
        setSortState(previous);
        toast.error(result.error);
      } else setList((l) => ({ ...commentList(result.page), sent: l.sent }));
    });
  }

  function loadMore() {
    if (!list.nextCursor) return;
    const cursor = list.nextCursor;
    startTransition(async () => {
      const result = await callAction(() => loadCommentsAction(postId, sort, cursor));
      if ("error" in result) toast.error(result.error);
      else setList((l) => addCommentsPage(l, result.page));
    });
  }

  async function loadReplies(parentId: string) {
    setLoadingReplies(parentId);
    const result = await callAction(() => loadRepliesAction(parentId, repliesAfter(list, parentId)));
    setLoadingReplies(null);
    if ("error" in result) toast.error(result.error);
    else setList((l) => addReplies(l, result.replies.items));
  }

  return {
    list,
    sort,
    setSort,
    isLoading,
    loadMore,
    loadReplies,
    loadingReplies,
    /** A comment the viewer just wrote. */
    addSent: (comment: CommentData) => setList((l) => addSentComment(l, comment)),
    /** A comment the viewer just deleted. */
    markDeleted: (id: string) =>
      setList((l) => patchComment(l, id, (c) => ({ ...c, isDeleted: true, body: null, authorId: "", authorHandle: "deleted" }))),
  };
}

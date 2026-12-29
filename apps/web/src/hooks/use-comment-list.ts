"use client";

import { useRef, useState } from "react";
import { loadCommentsAction, loadRepliesAction } from "@/actions/comments";
import { callAction } from "@/lib/call-action";
import { toast } from "@/components/ui/toast";
import { useSend } from "@/hooks/use-send";
import {
  addCommentsPage,
  addReplies,
  addSentComment,
  addThread,
  commentList,
  mergeComments,
  patchComment,
  refreshComments,
  replacePage,
  repliesAfter,
  sortLoaded,
  type CommentData,
  type CommentList,
  type CommentSort,
  type DatedCommentsPage,
  type DatedCommentThread,
} from "@/lib/comments";

/**
 * The comments loaded on a post page (#205). Starts from the server's first
 * page; sorting reloads it, scrolling and "Show more replies" add to it. When
 * the server sends the page again (after a change), its copies of the
 * comments replace the ones here. `thread`: the conversation around a linked
 * comment (#419), which stays in the list whatever the sort.
 *
 * The list knows its sort (#483). A sort that was picked waits in
 * `pendingSort` until its comments are here, and is dropped if they don't come.
 */
export function useCommentList(postId: string, initial: DatedCommentsPage, thread: DatedCommentThread | null) {
  const [list, setList] = useState<CommentList>(() => (thread ? addThread(commentList(initial), thread) : commentList(initial)));
  const [pendingSort, setPendingSort] = useState<CommentSort | null>(null);
  const picks = useRef(0);
  // The last page asked for, by its cursor: another list's page doesn't count here.
  const [asked, setAsked] = useState<{ cursor: string; error: string | null } | null>(null);
  const [added, setAdded] = useState(0);
  const [seen, setSeen] = useState(initial);
  const [, send] = useSend();
  const [loadingReplies, setLoadingReplies] = useState<string | null>(null);

  // A fresh first page from the server (router refresh): newer copies win.
  if (seen !== initial) {
    setSeen(initial);
    setList((l) => {
      const fresh = refreshComments(l, initial.items);
      return thread ? { ...fresh, items: mergeComments(fresh.items, thread.items) } : fresh;
    });
  }

  function setSort(next: CommentSort) {
    if (next === (pendingSort ?? list.sort)) return;
    // Only the last pick counts, whatever becomes of the ones before.
    const pick = ++picks.current;
    const sorted = sortLoaded(list, next);
    if (next === list.sort || sorted) {
      setPendingSort(null);
      setList((l) => sortLoaded(l, next) ?? l);
      return;
    }
    setPendingSort(next);
    send(async () => {
      const result = await callAction(() => loadCommentsAction(postId, next));
      if (pick !== picks.current) return;
      setPendingSort(null);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setAdded(0);
      setList((l) => replacePage(l, result.page, next));
    });
  }

  const current = asked?.cursor === list.nextCursor ? asked : null;
  const isLoadingMore = !!current && !current.error;

  function loadMore() {
    const cursor = list.nextCursor;
    if (!cursor || pendingSort || isLoadingMore) return;
    setAsked({ cursor, error: null });
    send(async () => {
      const result = await callAction(() => loadCommentsAction(postId, list.sort, cursor));
      if ("error" in result) {
        setAsked((a) => (a?.cursor === cursor ? { cursor, error: result.error } : a));
        return;
      }
      setAdded(result.page.items.filter((c) => !c.parentCommentId).length);
      setList((l) => addCommentsPage(l, result.page, cursor));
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
    /** The sort picked last, while its comments load; the list still has its own. */
    pendingSort,
    setSort,
    loadMore,
    isLoadingMore,
    /** Why the next page didn't load. */
    moreError: current?.error ?? null,
    /** Top-level comments the last page added, for screen readers. */
    added,
    loadReplies,
    loadingReplies,
    /** A comment the viewer just wrote. */
    addSent: (comment: CommentData) => setList((l) => addSentComment(l, comment)),
    /** A comment the viewer just deleted. */
    markDeleted: (id: string) =>
      setList((l) => patchComment(l, id, (c) => ({ ...c, isDeleted: true, body: null, authorId: "", authorHandle: "deleted" }))),
  };
}

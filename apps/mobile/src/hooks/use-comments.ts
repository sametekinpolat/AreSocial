import { useRef, useState } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  addCommentsPage,
  addReplies,
  addSentComment,
  addThread,
  commentList,
  patchComment as patchListComment,
  repliesAfter,
  sortLoaded,
  type CommentData,
  type CommentList,
  type CommentSort,
} from "@aresocial/shared/comments";
import { useToast } from "@/components/ui";
import { useAnnounceOnIOS } from "@/lib/announce";
import { api } from "@/lib/api";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { ALREADY_POSTED_MESSAGE } from "@aresocial/shared/client-key";
import { errorMessage, isStatus } from "@/lib/errors";
import { nextVote, type VoteCounts, type VoteValue } from "@/lib/votes";
import { commentDraftKey, useCommentDrafts } from "@/providers/comment-drafts";
import { useSession } from "@/providers/session";
import { patchCachedPost } from "./use-posts";
import { useRefreshOwnProfile } from "./use-profile";
import { announceScore } from "./use-vote";

/**
 * A post's comments (#178), a page at a time (#205): one `CommentList` per
 * post and sort, like the web, turned into a tree on screen. Scrolling and
 * "Show more replies" add to it. Writes go to the server first; votes
 * and saves change at once and roll back on failure. A linked comment (#419)
 * has a list of its own, with its conversation added.
 */
export const commentKeys = {
  all: (postId: string) => ["comments", postId] as const,
  list: (postId: string, sort: CommentSort = "best", linked: string | null = null) =>
    linked ? (["comments", postId, sort, linked] as const) : (["comments", postId, sort] as const),
};

/**
 * `extended`: scrolling or "Show more replies" added to the list. A reload
 * starts over from the first page. `linkMissing`: the linked comment isn't on this post.
 */
type LoadedComments = CommentList & { extended?: true; linkMissing?: true };

const extend = (list: LoadedComments): LoadedComments => ({ ...list, extended: true });

/** The conversation around a linked comment; `null` when it isn't on this post, or the server is older than the call. */
async function loadThread(postId: string, linked: string) {
  try {
    const thread = await api.comments.thread(linked);
    return thread.postId === postId ? thread : null;
  } catch (error) {
    if (isStatus(error, 404)) return null;
    throw error;
  }
}

const commentsQuery = (postId: string, sort: CommentSort, linked: string | null) =>
  queryOptions({
    queryKey: commentKeys.list(postId, sort, linked),
    queryFn: async (): Promise<LoadedComments> => {
      const [page, thread] = await Promise.all([api.posts.comments(postId, sort), linked ? loadThread(postId, linked) : null]);
      if (thread) return addThread(commentList(page, sort), thread);
      return linked ? { ...commentList(page, sort), linkMissing: true } : commentList(page, sort);
    },
    // Coming back to the app must not take away what was loaded further down, or
    // a comment just sent, which may not be on the first page (#376).
    refetchOnWindowFocus: ({ state: { data } }) => !data?.extended && !data?.sent.length,
  });

export function useComments(postId: string, sort: CommentSort = "best", linked: string | null = null) {
  return useQuery(commentsQuery(postId, sort, linked));
}

/**
 * The sort of the comments on screen (#483). Another one that was picked
 * waits in `pendingSort` until its comments are here, so the old ones stay
 * until then, and also when the new ones can't be loaded.
 */
export function useCommentSort(postId: string, linked: string | null = null) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [sort, setShown] = useState<CommentSort>("best");
  const [pendingSort, setPendingSort] = useState<CommentSort | null>(null);
  const picks = useRef(0);
  useAnnounceOnIOS(pendingSort && "Loading comments");

  const show = (next: CommentSort) => {
    setPendingSort(null);
    setShown(next);
  };

  const setSort = async (next: CommentSort) => {
    if (next === (pendingSort ?? sort)) return;
    // Only the last pick counts, whatever becomes of the ones before.
    const pick = ++picks.current;
    if (next === sort) return show(next);
    const query = commentsQuery(postId, next, linked);
    const list = queryClient.getQueryData<LoadedComments>(commentKeys.list(postId, sort, linked));
    const sorted = list && sortLoaded(list, next);
    if (sorted) queryClient.setQueryData<LoadedComments>(query.queryKey, sorted);
    // Opened before: shown at once, and loaded again if it's old.
    if (queryClient.getQueryData(query.queryKey)) return show(next);

    setPendingSort(next);
    try {
      await queryClient.fetchQuery(query);
      if (pick === picks.current) show(next);
    } catch (error) {
      if (pick !== picks.current) return;
      setPendingSort(null);
      toast(errorMessage(error), "danger");
    }
  };

  return { sort, pendingSort, setSort };
}

/** Changes every cached list of the post's comments (one per sort). */
function updateLists(queryClient: QueryClient, postId: string, update: (list: CommentList) => CommentList) {
  queryClient.setQueriesData<CommentList>({ queryKey: commentKeys.all(postId) }, (list) => list && update(list));
}

function patchComment(queryClient: QueryClient, postId: string, id: string, patch: (c: CommentData) => CommentData) {
  updateLists(queryClient, postId, (list) => patchListComment(list, id, patch));
}

/**
 * The page of top-level comments after `list`, the one on screen. It joins the
 * list it was asked for, also when another sort is shown by then: a request's
 * handlers follow the latest render, so they take the sort from its variables
 * (#483). Shaped for `ListFooter`.
 */
export function useMoreComments(postId: string, list: CommentList | undefined, linked: string | null = null) {
  const queryClient = useQueryClient();
  const load = useMutation({
    mutationFn: ({ sort, cursor }: { sort: CommentSort; cursor: string }) => api.posts.comments(postId, sort, cursor),
    onSuccess: (page, { sort, cursor }) =>
      queryClient.setQueryData<CommentList>(commentKeys.list(postId, sort, linked), (l) => l && extend(addCommentsPage(l, page, cursor))),
  });
  const cursor = list?.nextCursor;
  const isThis = !!cursor && load.variables?.cursor === cursor;
  return {
    isFetchingNextPage: isThis && load.isPending,
    isError: isThis && load.isError,
    error: load.error,
    hasNextPage: !!cursor,
    fetchNextPage: async () => {
      if (cursor && !(isThis && load.isPending)) load.mutate({ sort: list.sort, cursor });
    },
  };
}

/**
 * "Show N more replies": the next replies to one comment join the list that
 * asked for them. The post's other lists may not have that comment, or not
 * the replies before these (#419).
 */
export function useMoreReplies(postId: string, linked: string | null = null) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ parentId, sort }: { parentId: string; sort: CommentSort }) => {
      const list = queryClient.getQueryData<CommentList>(commentKeys.list(postId, sort, linked));
      return api.comments.replies(parentId, list && repliesAfter(list, parentId));
    },
    onSuccess: ({ items }, { sort }) =>
      queryClient.setQueryData<CommentList>(commentKeys.list(postId, sort, linked), (list) => list && extend(addReplies(list, items))),
    onError: (error) => toast(errorMessage(error), "danger"),
  });
}

const bumpCommentCount = (queryClient: QueryClient, postId: string, by: number) =>
  patchCachedPost(queryClient, postId, (post) => ({ ...post, commentCount: Math.max(0, post.commentCount + by) }));

/** Runs `action` for signed-in users; guests get the sign-in modal. */
export function useSignedIn() {
  const { status } = useSession();
  return (action: () => void) => () => {
    if (status === "signed-in") action();
    else router.push("/login");
  };
}

/**
 * What happened to a sent draft (#428). In the mutation's own handlers, so
 * it's also handled when the bar shows another comment or the post is closed.
 */
function useSentDraft() {
  const drafts = useCommentDrafts();
  const toast = useToast();
  return {
    sent: drafts.sent,
    /** An earlier try had saved it, without the latest changes (#369): the text becomes an edit of that comment. */
    savedBefore: (postId: string, key: string, comment: CommentData) => {
      drafts.toEdit(key, commentDraftKey(postId, { edit: comment.id }));
      toast(ALREADY_POSTED_MESSAGE);
    },
    failed: (key: string, what: string, error: unknown) => {
      const reason = errorMessage(error);
      if (!drafts.failed(key, reason) && reason) toast(`${what} ${reason}`, "danger");
    },
  };
}

/** Adding a comment or reply. The new comment joins the cached list, so it appears in place. */
export function useAddComment(postId: string) {
  const queryClient = useQueryClient();
  const draft = useSentDraft();
  const refreshOwnProfile = useRefreshOwnProfile();
  const key = (input: { parentCommentId?: string }) => commentDraftKey(postId, { replyTo: input.parentCommentId });
  return useMutation({
    mutationFn: (input: { content: RichTextDoc; parentCommentId?: string; clientKey: string }) => api.posts.comment(postId, input),
    onSuccess: (comment, input) => {
      // Loaded meanwhile, when an earlier try had posted it and its answer got lost (#369).
      const lists = queryClient.getQueriesData<CommentList>({ queryKey: commentKeys.all(postId) });
      const known = lists.some(([, list]) => list?.items.some((c) => c.id === comment.id));
      updateLists(queryClient, postId, (list) => addSentComment(list, comment));
      if (!known) bumpCommentCount(queryClient, postId, 1);
      refreshOwnProfile();
      if (comment.draftChanged) draft.savedBefore(postId, key(input), comment);
      else draft.sent(key(input));
    },
    onError: (error, input) => draft.failed(key(input), input.parentCommentId ? "Your reply wasn't sent." : "Your comment wasn't sent.", error),
  });
}

export function useEditComment(postId: string) {
  const refreshOwnProfile = useRefreshOwnProfile();
  const queryClient = useQueryClient();
  const draft = useSentDraft();
  return useMutation({
    mutationFn: ({ id, content }: { id: string; content: RichTextDoc }) => api.comments.edit(id, content),
    onSuccess: (comment, { id }) => {
      patchComment(queryClient, postId, comment.id, () => comment);
      refreshOwnProfile();
      draft.sent(commentDraftKey(postId, { edit: id }));
    },
    onError: (error, { id }) => draft.failed(commentDraftKey(postId, { edit: id }), "Your edit wasn't saved.", error),
  });
}

/** What a deleted comment looks like to everyone, as the API sends it. */
export const asDeleted = (c: CommentData): CommentData => ({
  ...c,
  body: null,
  content: null,
  isDeleted: true,
  upvotes: 0,
  downvotes: 0,
  authorId: "",
  authorHandle: "deleted",
  authorUsername: null,
  authorKarma: 0,
  myVote: null,
  isSaved: false,
  isHidden: false,
});

export function useDeleteComment(postId: string) {
  const refreshOwnProfile = useRefreshOwnProfile();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (id: string) => api.comments.delete(id),
    onSuccess: (_, id) => {
      patchComment(queryClient, postId, id, asDeleted);
      bumpCommentCount(queryClient, postId, -1);
      refreshOwnProfile();
      toast("Comment deleted.", "success");
    },
    onError: (error) => toast(errorMessage(error), "danger"),
  });
}

/** Voting on a comment, like `useVotePost`: instant, corrected by the server, rolled back on failure. */
export function useVoteComment(postId: string, comment: CommentData) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const signedIn = useSignedIn();
  const set = (counts: VoteCounts) => patchComment(queryClient, postId, comment.id, (c) => ({ ...c, ...counts }));

  const mutation = useMutation({
    mutationFn: ({ next }: { next: VoteCounts; previous: VoteCounts }) => api.comments.vote(comment.id, next.myVote ?? 0),
    onMutate: ({ next }) => {
      set(next);
      announceScore(next);
    },
    onSuccess: set,
    onError: (error, { previous }) => {
      set(previous);
      announceScore(previous);
      toast(errorMessage(error), "danger");
    },
  });

  const vote = (pressed: VoteValue) =>
    signedIn(() => {
      if (mutation.isPending) return;
      const previous: VoteCounts = { upvotes: comment.upvotes, downvotes: comment.downvotes, myVote: comment.myVote };
      mutation.mutate({ next: nextVote(previous, pressed), previous });
    })();

  /** Double-tap (#109): only ever adds an upvote, never removes one. */
  const upvote = () => {
    if (comment.myVote !== 1) vote(1);
  };

  return { vote, upvote, isPending: mutation.isPending };
}

/** Saving a comment: instant, with the web's toasts; rolled back on failure. */
export function useSaveComment(postId: string, comment: CommentData) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const signedIn = useSignedIn();
  const set = (isSaved: boolean) => patchComment(queryClient, postId, comment.id, (c) => ({ ...c, isSaved }));

  const mutation = useMutation({
    mutationFn: (saved: boolean) => api.comments.save(comment.id, saved),
    onMutate: set,
    onSuccess: ({ saved }) => {
      set(saved);
      toast(saved ? "Comment saved" : "Removed from saved", "success");
    },
    onError: (error, saved) => {
      set(!saved);
      toast(errorMessage(error), "danger");
    },
  });

  const toggle = signedIn(() => {
    if (!mutation.isPending) mutation.mutate(!comment.isSaved);
  });
  return { toggle, isPending: mutation.isPending };
}

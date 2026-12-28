import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  addCommentsPage,
  addReplies,
  addSentComment,
  addThread,
  commentList,
  patchComment as patchListComment,
  repliesAfter,
  type CommentData,
  type CommentList,
  type CommentSort,
} from "@aresocial/shared/comments";
import { useToast } from "@/components/ui";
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
 * post and sort, like the web, turned into a tree on screen. "Load more"
 * and "Show more replies" add to it. Writes go to the server first; votes
 * and saves change at once and roll back on failure. A linked comment (#419)
 * has a list of its own, with its conversation added.
 */
export const commentKeys = {
  all: (postId: string) => ["comments", postId] as const,
  list: (postId: string, sort: CommentSort = "best", linked: string | null = null) =>
    linked ? (["comments", postId, sort, linked] as const) : (["comments", postId, sort] as const),
};

/**
 * `extended`: "Load more" or "Show more replies" added to the list. A reload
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

export function useComments(postId: string, sort: CommentSort = "best", linked: string | null = null) {
  return useQuery({
    queryKey: commentKeys.list(postId, sort, linked),
    queryFn: async (): Promise<LoadedComments> => {
      const [page, thread] = await Promise.all([api.posts.comments(postId, sort), linked ? loadThread(postId, linked) : null]);
      if (thread) return addThread(commentList(page), thread);
      return linked ? { ...commentList(page), linkMissing: true } : commentList(page);
    },
    // Switching the sort keeps the old list on screen until the new one comes.
    placeholderData: keepPreviousData,
    // Coming back to the app must not take away what was loaded further down, or
    // a comment just sent, which may not be on the first page (#376).
    refetchOnWindowFocus: ({ state: { data } }) => !data?.extended && !data?.sent.length,
  });
}

/** Changes every cached list of the post's comments (one per sort). */
function updateLists(queryClient: QueryClient, postId: string, update: (list: CommentList) => CommentList) {
  queryClient.setQueriesData<CommentList>({ queryKey: commentKeys.all(postId) }, (list) => list && update(list));
}

function patchComment(queryClient: QueryClient, postId: string, id: string, patch: (c: CommentData) => CommentData) {
  updateLists(queryClient, postId, (list) => patchListComment(list, id, patch));
}

/** "Load more comments": the next page of top-level comments joins the list. */
export function useMoreComments(postId: string, sort: CommentSort, linked: string | null = null) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (cursor: string) => api.posts.comments(postId, sort, cursor),
    onSuccess: (page) =>
      queryClient.setQueryData<CommentList>(commentKeys.list(postId, sort, linked), (list) => list && extend(addCommentsPage(list, page))),
    onError: (error) => toast(errorMessage(error), "danger"),
  });
}

/**
 * "Show N more replies": the next replies to one comment join the list that
 * asked for them. The post's other lists may not have that comment, or not
 * the replies before these (#419).
 */
export function useMoreReplies(postId: string, sort: CommentSort, linked: string | null = null) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = commentKeys.list(postId, sort, linked);
  return useMutation({
    mutationFn: (parentId: string) => {
      const list = queryClient.getQueryData<CommentList>(key);
      return api.comments.replies(parentId, list && repliesAfter(list, parentId));
    },
    onSuccess: ({ items }) => queryClient.setQueryData<CommentList>(key, (list) => list && extend(addReplies(list, items))),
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
      const parentId = comment.parentCommentId;
      // A list without the parent would show the reply as a top-level comment (#419).
      updateLists(queryClient, postId, (list) =>
        !parentId || list.items.some((c) => c.id === parentId) ? addSentComment(list, comment) : list
      );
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

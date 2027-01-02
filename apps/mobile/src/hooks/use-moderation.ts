import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { MessageResponse, ModerationCommentsResponse, ModerationRemovedComment, ModerationRemovedPost, ModerationListedPost, ModerationReport, ModerationReportStatus, Page, PlatformReport } from "@aresocial/shared/api";
import type { ModerationPostFilter, PlatformDecisionInput } from "@aresocial/shared/validations/api";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { nextCursor } from "./use-posts";
import type { SheetError } from "./use-sheet-error";

/**
 * Community moderation (#270): the queue and the daily actions, the web's
 * moderation panel. The server checks every permission; the app only hides
 * what a moderator can't do.
 */

export const moderationKeys = {
  panel: (name: string) => ["moderation", name.toLowerCase()] as const,
  /** Under the panel's key, so whatever refreshes the panel refreshes its reports. */
  reports: (name: string, status: ModerationReportStatus) => ["moderation", name.toLowerCase(), "reports", status] as const,
  /** The site-wide queue (#464). Not under "moderation", where every key is a community's name. */
  platform: ["platform-moderation"] as const,
};

/** `enabled: false` skips it, e.g. on a community the viewer doesn't moderate. */
export function useModerationPanel(name: string, { enabled = true } = {}) {
  const { status } = useSession();
  return useQuery({
    queryKey: moderationKeys.panel(name),
    queryFn: () => api.communities.moderation.panel(name),
    enabled: enabled && status === "signed-in",
  });
}

/** A community's reports of one status, a page at a time (#410). Each page has the counts of the whole queue. */
export function useModerationReports(name: string, status: ModerationReportStatus) {
  const session = useSession();
  return useInfiniteQuery({
    queryKey: moderationKeys.reports(name, status),
    queryFn: ({ pageParam }) => api.communities.moderation.reports(name, { status, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor<ModerationReport>,
    enabled: session.status === "signed-in",
  });
}

type ActionOptions<V> = { refetchAll?: (vars: V) => boolean; sheet?: SheetError };

/**
 * One moderation action. A toast says how it went; with `sheet`, the sheet it
 * runs from says what failed (#491). Removing or pinning changes what feeds
 * and post pages show, so everything is refetched, like the web refreshing its
 * pages. So does a ban (#401): the member count, the team and event numbers.
 * Mutes and lifting a restriction only touch the queue.
 * A conflict, or an item that is gone, means someone else was first, so the
 * queue is refetched too (#410, #474).
 */
function useModAction<V>(name: string, run: (vars: V) => Promise<MessageResponse>, options?: ActionOptions<V>) {
  return useQueueAction(moderationKeys.panel(name), run, options);
}

/** The same for any queue; `queryKey` is what a small change refetches. */
function useQueueAction<V>(queryKey: QueryKey, run: (vars: V) => Promise<MessageResponse>, { refetchAll = () => true, sheet }: ActionOptions<V> = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: run,
    onMutate: () => sheet?.start(),
    onSuccess: ({ message }, vars) => {
      toast(message, "success");
      return refetchAll(vars) ? queryClient.invalidateQueries() : queryClient.invalidateQueries({ queryKey });
    },
    onError: (e, _vars, fail) => {
      if (fail) fail(errorMessage(e));
      else toast(errorMessage(e), "danger");
      if (isApiError(e, "CONFLICT") || isApiError(e, "NOT_FOUND")) return queryClient.invalidateQueries({ queryKey });
    },
  });
}

export type ReportDecision = { id: string; decision: "dismiss" } | { id: string; decision: "resolve"; action: Parameters<typeof api.communities.moderation.resolveReport>[2]; reason?: string };

export function useDecideReport(name: string, sheet?: SheetError) {
  return useModAction(name, (d: ReportDecision) =>
    d.decision === "dismiss"
      ? api.communities.moderation.dismissReport(name, d.id)
      : api.communities.moderation.resolveReport(name, d.id, d.action, d.reason),
    { sheet }
  );
}

export function useRemoveContent(name: string, sheet: SheetError) {
  return useModAction(name, ({ kind, id, reason }: { kind: "post" | "comment"; id: string; reason?: string }) =>
    kind === "post" ? api.communities.moderation.removePost(name, id, reason) : api.communities.moderation.removeComment(name, id, reason),
    { sheet }
  );
}

/** The community's posts, or its pinned ones, newest first, a page at a time (#463). Each page has the number of pinned ones. */
export function useModerationPosts(name: string, filter: ModerationPostFilter) {
  return useInfiniteQuery({
    queryKey: [...moderationKeys.panel(name), "posts", filter],
    queryFn: ({ pageParam }) => api.communities.moderation.posts(name, { filter, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor<ModerationListedPost>,
  });
}

/** The community's comments, newest first, a page at a time (#463). */
export function useModerationComments(name: string) {
  return useInfiniteQuery({
    queryKey: [...moderationKeys.panel(name), "comments"],
    queryFn: ({ pageParam }) => api.communities.moderation.comments(name, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor<ModerationCommentsResponse["items"][number]>,
  });
}

/** What moderators removed, latest first, a page at a time (#454). Under the panel's key, so it refreshes with it. */
export function useRemovedContent(name: string, kind: "post" | "comment") {
  return useInfiniteQuery({
    queryKey: [...moderationKeys.panel(name), "removed", kind],
    queryFn: ({ pageParam }): Promise<Page<ModerationRemovedPost | ModerationRemovedComment>> =>
      kind === "post" ? api.communities.moderation.removedPosts(name, pageParam) : api.communities.moderation.removedComments(name, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor<ModerationRemovedPost | ModerationRemovedComment>,
  });
}

/** Brings back a post or comment a moderator removed (#454). */
export function useRestoreContent(name: string, sheet: SheetError) {
  return useModAction(name, ({ kind, id, reason }: { kind: "post" | "comment"; id: string; reason?: string }) =>
    kind === "post" ? api.communities.moderation.restorePost(name, id, reason) : api.communities.moderation.restoreComment(name, id, reason),
    { sheet }
  );
}

/** Gives a post another flair, or none (#320). */
export function useSetPostFlair(name: string) {
  return useModAction(name, ({ id, flairId }: { id: string; flairId: string | null }) => api.communities.moderation.setPostFlair(name, id, flairId));
}

export function useSetPinned(name: string) {
  return useModAction(name, ({ id, pinned }: { id: string; pinned: boolean }) => api.communities.moderation.setPinned(name, id, pinned));
}

/** Hides or shows one post's link preview (#104). */
export function useSetLinkPreviewHidden(name: string) {
  return useModAction(name, ({ id, hidden }: { id: string; hidden: boolean }) =>
    api.communities.moderation.setLinkPreviewHidden(name, id, hidden)
  );
}

/** Global moderators: removes a link preview's image from every post with that link (#104). */
export function useRemoveLinkPreviewImage(name: string) {
  return useModAction(name, (id: string) => api.communities.moderation.removeLinkPreviewImage(name, id));
}

export function useRestrict(name: string, sheet: SheetError) {
  return useModAction(name, (input: Parameters<typeof api.communities.moderation.restrict>[1]) => api.communities.moderation.restrict(name, input), {
    refetchAll: (input) => input.type === "BAN",
    sheet,
  });
}

export function useLiftRestriction(name: string) {
  return useModAction(name, (id: string) => api.communities.moderation.lift(name, id), { refetchAll: () => false });
}

/** A removed post's photos. Signed URLs expire quickly, so they're never kept once the viewer closes. */
export function useHiddenPhotos(name: string, postId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["moderation", name.toLowerCase(), "photos", postId],
    queryFn: () => api.communities.moderation.hiddenPhotos(name, postId),
    enabled,
    gcTime: 0,
    staleTime: 0,
    // Each load can be recorded in the evidence access log (#376).
    refetchOnWindowFocus: false,
  });
}

// ─── Site-wide reports (#464) ────────────────────────────────────────────────

/** The site-wide queue's reports of one status, a page at a time. Global moderators with an authenticator app only. */
export function usePlatformReports(status: ModerationReportStatus) {
  const session = useSession();
  return useInfiniteQuery({
    queryKey: [...moderationKeys.platform, "reports", status],
    queryFn: ({ pageParam }) => api.platformModeration.reports({ status, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor<PlatformReport>,
    enabled: session.status === "signed-in",
  });
}

export function useDecidePlatformReport(sheet: SheetError) {
  return useQueueAction(
    moderationKeys.platform,
    ({ id, ...decision }: PlatformDecisionInput & { id: string }) => api.platformModeration.decide(id, decision),
    { refetchAll: ({ decision }) => decision === "remove", sheet }
  );
}

/**
 * Opens a reported message with the ones around it. Each call is logged, so it
 * runs only on a button press: never again by itself, and not later when the
 * connection returns. `reset` on closing drops the text.
 */
export function useOpenReportedMessages() {
  return useMutation({
    mutationFn: (reportId: string) => api.platformModeration.openMessages(reportId),
    networkMode: "always",
    retry: false,
    gcTime: 0,
  });
}

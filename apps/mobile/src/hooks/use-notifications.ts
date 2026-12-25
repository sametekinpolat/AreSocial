import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { AppNotification, NotificationsResponse, UnreadCountResponse } from "@aresocial/shared/api";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { directoryKey } from "./use-communities";
import { myCommunitiesKey } from "./use-my-communities";
import { useRefreshOwnProfile } from "./use-profile";

/** Notifications (#163): the web's list, read marks and invite answers. */
export const notificationKeys = {
  list: ["notifications"] as const,
  unread: ["notifications", "unread"] as const,
  /** Read marks and invite answers on their way to the server. */
  changes: ["notifications", "change"] as const,
};

/** `useLiveNotifications` keeps the list current, also on return to the app. */
export function useNotifications() {
  const { status } = useSession();
  return useQuery({
    queryKey: notificationKeys.list,
    queryFn: () => api.me.notifications.list(),
    enabled: status === "signed-in",
    refetchOnWindowFocus: false,
  });
}

/**
 * The unread count for the Alerts tab; nothing for guests. The live stream
 * keeps it current, and checks `/me/unread` every 60 s while it can't
 * connect (#341) and on return to the app, so this doesn't load on its own.
 */
export function useUnreadCount() {
  const { status } = useSession();
  const query = useQuery({
    queryKey: notificationKeys.unread,
    queryFn: () => api.me.notifications.unread(),
    enabled: status === "signed-in",
    refetchOnWindowFocus: false,
  });
  return status === "signed-in" ? (query.data?.unread ?? 0) : 0;
}

/**
 * Changes the cached list and counts at once, before the server answers. The
 * badge goes down by as much as the list's total: it can already count a newer
 * one that isn't in the list. `total` counts what's left when the change also
 * covers notifications the list has no room for. Returns the function that
 * takes the change back when it can't be saved.
 */
function patchCached(
  queryClient: QueryClient,
  patch: (n: AppNotification) => AppNotification,
  total?: (items: AppNotification[]) => number
) {
  const before = queryClient.getQueryData<NotificationsResponse>(notificationKeys.list);
  if (!before) return () => {};
  const countUnread = (items: AppNotification[]) => items.filter((n) => !n.isRead).length;
  const items = before.items.map(patch);
  const unread = total ? total(items) : Math.max(0, before.unread - (countUnread(before.items) - countUnread(items)));
  const badge = queryClient.getQueryData<UnreadCountResponse>(notificationKeys.unread);
  const list = queryClient.setQueryData<NotificationsResponse>(notificationKeys.list, { items, unread });
  const newBadge = queryClient.setQueryData<UnreadCountResponse>(notificationKeys.unread, {
    unread: badge ? Math.max(0, badge.unread - (before.unread - unread)) : unread,
  });
  return () => {
    // Anything loaded or received since is newer than what was here before.
    if (queryClient.getQueryData(notificationKeys.list) === list) queryClient.setQueryData(notificationKeys.list, before);
    if (badge && queryClient.getQueryData(notificationKeys.unread) === newBadge) queryClient.setQueryData(notificationKeys.unread, badge);
  };
}

/**
 * Loads the list again if it is on screen, once every change has reached the
 * server: until then it could bring an item just read back as unread (#376).
 * `own`: the caller is itself a change that is finishing.
 */
export function reloadNotifications(queryClient: QueryClient, { own = false, throwOnError = false } = {}) {
  const changing = queryClient.isMutating({ mutationKey: notificationKeys.changes }) > (own ? 1 : 0);
  return queryClient.invalidateQueries(
    { queryKey: notificationKeys.list, exact: true, refetchType: changing ? "none" : "active" },
    { throwOnError }
  );
}

/** Before a change: stops a load that is under way, whose answer may be older. Says whether to load again afterwards. */
async function stopLoading(queryClient: QueryClient) {
  const state = queryClient.getQueryState(notificationKeys.list);
  await queryClient.cancelQueries({ queryKey: notificationKeys.list, exact: true });
  return { reload: state?.fetchStatus === "fetching" || !!state?.isInvalidated };
}

/** After a change: makes up for a load that was stopped or put off. */
function loadIfDue(queryClient: QueryClient, reload = false) {
  if (reload || queryClient.getQueryState(notificationKeys.list)?.isInvalidated) void reloadNotifications(queryClient, { own: true });
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: notificationKeys.changes,
    mutationFn: (id: string) => api.me.notifications.read(id),
    onMutate: async (id) => {
      const context = await stopLoading(queryClient);
      const undo = patchCached(queryClient, (n) => (n.id === id ? { ...n, isRead: true } : n));
      return { ...context, undo };
    },
    onError: (_, __, context) => context?.undo(),
    onSettled: (_, error, __, context) => loadIfDue(queryClient, !!error || context?.reload),
  });
}

/**
 * `upTo`: the `createdAt` of the newest notification shown (#380). Newer ones
 * stay unread; unread ones older than the loaded list are marked too.
 */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: notificationKeys.changes,
    mutationFn: (upTo: string) => api.me.notifications.readAll(upTo),
    onMutate: async (upTo) => {
      const context = await stopLoading(queryClient);
      const undo = patchCached(
        queryClient,
        (n) => (n.createdAt <= upTo ? { ...n, isRead: true } : n),
        (items) => items.filter((n) => !n.isRead).length
      );
      return { ...context, undo };
    },
    onError: (_, __, context) => context?.undo(),
    onSettled: (_, error, __, context) => loadIfDue(queryClient, !!error || context?.reload),
  });
}

/** Accept (join) or decline an invite. Joining refreshes the lists of your communities. */
export function useAnswerInvite() {
  const queryClient = useQueryClient();
  const refreshOwnProfile = useRefreshOwnProfile();
  return useMutation({
    mutationKey: notificationKeys.changes,
    mutationFn: ({ inviteId, accept }: { notificationId: string; inviteId: string; accept: boolean; communityName: string | null }) =>
      api.invites.answer(inviteId, accept),
    onMutate: () => stopLoading(queryClient),
    onSuccess: ({ status }, { notificationId, inviteId, communityName }) => {
      patchCached(queryClient, (n) => (n.inviteId === inviteId ? { ...n, inviteStatus: status, isRead: true } : n));
      if (status === "ACCEPTED") {
        void queryClient.invalidateQueries({ queryKey: myCommunitiesKey });
        void queryClient.invalidateQueries({ queryKey: directoryKey });
        if (communityName) void queryClient.invalidateQueries({ queryKey: ["community", communityName] });
        refreshOwnProfile();
      }
      // Answering reads the notification, on the server too.
      return api.me.notifications.read(notificationId).catch(() => undefined);
    },
    onSettled: (_, __, ___, context) => loadIfDue(queryClient, context?.reload),
  });
}

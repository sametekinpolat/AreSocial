import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { AppNotification, NotificationsResponse } from "@aresocial/shared/api";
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

/** Changes the cached list and count at once, before the server answers. */
function patchCached(queryClient: QueryClient, patch: (n: AppNotification) => AppNotification) {
  queryClient.setQueryData<NotificationsResponse>(notificationKeys.list, (data) => {
    if (!data) return data;
    const items = data.items.map(patch);
    return { items, unread: items.filter((n) => !n.isRead).length };
  });
  const list = queryClient.getQueryData<NotificationsResponse>(notificationKeys.list);
  if (list) queryClient.setQueryData(notificationKeys.unread, { unread: list.unread });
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
      patchCached(queryClient, (n) => (n.id === id ? { ...n, isRead: true } : n));
      return context;
    },
    onSettled: (_, error, __, context) => loadIfDue(queryClient, !!error || context?.reload),
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: notificationKeys.changes,
    mutationFn: () => api.me.notifications.readAll(),
    onMutate: async () => {
      const context = await stopLoading(queryClient);
      patchCached(queryClient, (n) => ({ ...n, isRead: true }));
      return context;
    },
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

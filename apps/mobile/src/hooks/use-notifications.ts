import { AccessibilityInfo } from "react-native";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { AppNotification, NotificationsResponse, UnreadCountResponse } from "@aresocial/shared/api";
import { NOTIFICATION_TYPE_FILTER } from "@aresocial/shared/notifications";
import type { NotificationFilter } from "@aresocial/shared/validations/api";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { directoryKey } from "./use-communities";
import { myCommunitiesKey } from "./use-my-communities";
import { useRefreshOwnProfile } from "./use-profile";

/** Notifications (#163): the web's list, read marks and invite answers. */
export const notificationKeys = {
  /** Every filter's list. */
  lists: ["notifications", "list"] as const,
  list: (filter: NotificationFilter) => ["notifications", "list", filter] as const,
  unread: ["notifications", "unread"] as const,
  /** Read marks and invite answers on their way to the server. */
  changes: ["notifications", "change"] as const,
};

/** `createdAt` of the oldest one loaded. */
const oldest = (list: NotificationsResponse | undefined) => list?.items.at(-1)?.createdAt;

/**
 * One filter's list (#475). A reload asks for everything it has loaded, so older
 * ones stay. `useLiveNotifications` keeps it current, also on return to the app.
 */
export function useNotifications(filter: NotificationFilter) {
  const { status } = useSession();
  const queryClient = useQueryClient();
  const queryKey = notificationKeys.list(filter);
  const loaded = () => oldest(queryClient.getQueryData<NotificationsResponse>(queryKey));
  return useQuery({
    queryKey,
    queryFn: async () => {
      for (;;) {
        const since = loaded();
        const list = await api.me.notifications.list({ filter, since });
        // Older ones came meanwhile: load again, with those.
        if (loaded() === since) return list;
      }
    },
    enabled: status === "signed-in",
    refetchOnWindowFocus: false,
  });
}

/** Loads the batch after `list`, a filter's loaded list (#475). Shaped for `ListFooter`. */
export function useOlderNotifications(filter: NotificationFilter, list: NotificationsResponse | undefined) {
  const queryClient = useQueryClient();
  const load = useMutation({
    mutationFn: (page: { filter: NotificationFilter; cursor: string }) => api.me.notifications.list(page),
    onSuccess: ({ items, nextCursor }, { filter, cursor }) => {
      queryClient.setQueryData<NotificationsResponse>(notificationKeys.list(filter), (list) => {
        // Skip the batch if the list changed while it was loading.
        if (!list || list.nextCursor !== cursor) return list;
        const shown = new Set(list.items.map((n) => n.id));
        return { ...list, items: [...list.items, ...items.filter((n) => !shown.has(n.id))], nextCursor };
      });
      const loaded = `${items.length} older ${items.length === 1 ? "notification" : "notifications"} loaded.`;
      AccessibilityInfo.announceForAccessibilityWithOptions(nextCursor ? loaded : `${loaded} There are no more.`, { queue: true });
    },
  });
  const isThis = load.variables?.filter === filter;
  const cursor = list?.nextCursor;
  return {
    isFetchingNextPage: isThis && load.isPending,
    isError: isThis && load.isError,
    error: load.error,
    /** False at the end, and for servers older than pages. */
    hasNextPage: !!cursor,
    /** Whether any were loaded this way. */
    hasLoaded: isThis && load.isSuccess,
    fetchNextPage: async () => {
      if (cursor && !(isThis && load.isPending)) load.mutate({ filter, cursor });
    },
  };
}

/** Whether a filter shows it: servers older than filters send every type. Types newer than the app are under All and Unread. */
export function isInFilter(n: AppNotification, filter: NotificationFilter) {
  if (filter === "all") return true;
  return filter === "unread" ? !n.isRead : NOTIFICATION_TYPE_FILTER[n.type] === filter;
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

/** The unread count if it's known already; loads nothing. */
export function useKnownUnreadCount() {
  return useQuery({ queryKey: notificationKeys.unread, queryFn: () => api.me.notifications.unread(), enabled: false }).data?.unread;
}

/**
 * Changes the cached lists and counts at once, before the server answers. The
 * badge goes down by as much as the list's total: it can already count a newer
 * one that isn't in the list. `all`: the change also covers unread ones that
 * aren't loaded, so only unread ones still in a list are left. Returns the
 * function that takes the change back when it can't be saved.
 */
function patchCached(queryClient: QueryClient, patch: (n: AppNotification) => AppNotification, { all = false } = {}) {
  const lists = queryClient
    .getQueryCache()
    .findAll({ queryKey: notificationKeys.lists })
    .flatMap(({ queryKey, state }) => (state.data ? [{ queryKey, before: state.data as NotificationsResponse, updatedAt: state.dataUpdatedAt }] : []))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  if (!lists.length) return () => {};

  const patched = lists.map((list) => ({ ...list, items: list.before.items.map(patch) }));
  // One notification can be in several lists.
  const unreadIn = (pages: AppNotification[][]) => new Set(pages.flat().filter((n) => !n.isRead).map((n) => n.id)).size;
  const left = unreadIn(patched.map((l) => l.items));
  const readNow = unreadIn(lists.map((l) => l.before.items)) - left;
  const total = (before: number) => (all ? left : Math.max(0, before - readNow));

  const undo = patched.map(({ queryKey, before, updatedAt, items }) => {
    const after = queryClient.setQueryData<NotificationsResponse>(queryKey, { ...before, items, unread: total(before.unread) }, { updatedAt });
    return () => {
      // Anything loaded or received since is newer than what was here before.
      if (queryClient.getQueryData(queryKey) === after) queryClient.setQueryData(queryKey, before, { updatedAt });
    };
  });
  const { unread } = lists[0].before;
  const badge = queryClient.getQueryData<UnreadCountResponse>(notificationKeys.unread);
  const newBadge = queryClient.setQueryData<UnreadCountResponse>(notificationKeys.unread, {
    unread: badge ? Math.max(0, badge.unread - (unread - total(unread))) : total(unread),
  });
  return () => {
    undo.forEach((takeBack) => takeBack());
    if (badge && queryClient.getQueryData(notificationKeys.unread) === newBadge) queryClient.setQueryData(notificationKeys.unread, badge);
  };
}

/**
 * Loads the list on screen again, and the other filters' when they are next
 * opened, once every change has reached the server: until then it could bring
 * an item just read back as unread (#376).
 * `own`: the caller is itself a change that is finishing.
 */
export function reloadNotifications(queryClient: QueryClient, { own = false, throwOnError = false } = {}) {
  const changing = queryClient.isMutating({ mutationKey: notificationKeys.changes }) > (own ? 1 : 0);
  return queryClient.invalidateQueries({ queryKey: notificationKeys.lists, refetchType: changing ? "none" : "active" }, { throwOnError });
}

/** The states of the list on screen. */
const openLists = (queryClient: QueryClient) =>
  queryClient.getQueryCache().findAll({ queryKey: notificationKeys.lists, type: "active" }).map((query) => query.state);

/** Before a change: stops a load that is under way, whose answer may be older. Says whether to load again afterwards. */
async function stopLoading(queryClient: QueryClient) {
  const reload = openLists(queryClient).some((state) => state.fetchStatus === "fetching" || state.isInvalidated);
  await queryClient.cancelQueries({ queryKey: notificationKeys.lists });
  return { reload };
}

/** After a change: makes up for a load that was stopped or put off. */
function loadIfDue(queryClient: QueryClient, reload = false) {
  if (reload || openLists(queryClient).some((state) => state.isInvalidated)) void reloadNotifications(queryClient, { own: true });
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
 * `upTo`: the `createdAt` of your newest notification at the last load (#380, #475). Newer ones
 * stay unread; unread ones older than the loaded list are marked too.
 */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: notificationKeys.changes,
    mutationFn: (upTo: string) => api.me.notifications.readAll(upTo),
    onMutate: async (upTo) => {
      const context = await stopLoading(queryClient);
      const undo = patchCached(queryClient, (n) => (n.createdAt <= upTo ? { ...n, isRead: true } : n), { all: true });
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

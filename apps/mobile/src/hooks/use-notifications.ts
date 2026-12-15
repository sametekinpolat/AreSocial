import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { AppNotification, NotificationsResponse } from "@aresocial/shared/api";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { directoryKey } from "./use-communities";
import { myCommunitiesKey } from "./use-my-communities";

/** Notifications (#163): the web's list, read marks and invite answers. */
export const notificationKeys = {
  list: ["notifications"] as const,
  unread: ["notifications", "unread"] as const,
};

/** How often the Alerts badge checks for new notifications while the app is open. */
export const UNREAD_POLL_MS = 60_000;

export function useNotifications() {
  const { status } = useSession();
  return useQuery({ queryKey: notificationKeys.list, queryFn: () => api.me.notifications.list(), enabled: status === "signed-in" });
}

/** The unread count for the Alerts tab; nothing for guests. */
export function useUnreadCount() {
  const { status } = useSession();
  const query = useQuery({
    queryKey: notificationKeys.unread,
    queryFn: () => api.me.notifications.unread(),
    enabled: status === "signed-in",
    refetchInterval: UNREAD_POLL_MS,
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

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.me.notifications.read(id),
    onMutate: (id) => patchCached(queryClient, (n) => (n.id === id ? { ...n, isRead: true } : n)),
    onError: () => queryClient.invalidateQueries({ queryKey: notificationKeys.list }),
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.me.notifications.readAll(),
    onMutate: () => patchCached(queryClient, (n) => ({ ...n, isRead: true })),
    onError: () => queryClient.invalidateQueries({ queryKey: notificationKeys.list }),
  });
}

/** Accept (join) or decline an invite. Joining refreshes the lists of your communities. */
export function useAnswerInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ inviteId, accept }: { notificationId: string; inviteId: string; accept: boolean; communityName: string | null }) =>
      api.invites.answer(inviteId, accept),
    onSuccess: ({ status }, { notificationId, inviteId, communityName }) => {
      // Answering reads the notification, on the server too.
      void api.me.notifications.read(notificationId).catch(() => undefined);
      patchCached(queryClient, (n) => (n.inviteId === inviteId ? { ...n, inviteStatus: status, isRead: true } : n));
      if (status === "ACCEPTED") {
        void queryClient.invalidateQueries({ queryKey: myCommunitiesKey });
        void queryClient.invalidateQueries({ queryKey: directoryKey });
        if (communityName) void queryClient.invalidateQueries({ queryKey: ["community", communityName] });
      }
    },
  });
}

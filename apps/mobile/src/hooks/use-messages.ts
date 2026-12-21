import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import type {
  ConversationResponse,
  ConversationSummary,
  DirectMessage,
  InboxResponse,
  StreamEvent,
  UnreadCounts,
} from "@aresocial/shared/api";
import type { WhoCanMessage } from "@aresocial/shared/validations/messages";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { notificationKeys } from "./use-notifications";

/**
 * Direct messages (#341): the inbox, one conversation, sending, and the
 * cache updates the live stream makes. Same API as the web (#340).
 */
export const messageKeys = {
  inbox: ["messages", "inbox"] as const,
  conversation: (id: string) => ["messages", "conversation", id] as const,
  unread: ["messages", "unread"] as const,
  eligibility: (userId: string) => ["messages", "can-message", userId] as const,
  settings: ["messages", "settings"] as const,
};

type Inbox = InfiniteData<InboxResponse, string | undefined>;
type Conversation = InfiniteData<ConversationResponse, string | undefined>;

/** Both header counts, from `/me/unread` or the stream. */
export function setUnreadCounts(queryClient: QueryClient, counts: UnreadCounts) {
  queryClient.setQueryData(messageKeys.unread, counts);
  queryClient.setQueryData(notificationKeys.unread, { unread: counts.notifications });
}

/** Unread conversations, for the top bar's Messages icon. The stream keeps it current. */
export function useUnreadMessages() {
  const { status } = useSession();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: messageKeys.unread,
    queryFn: async () => {
      const counts = await api.me.unread();
      setUnreadCounts(queryClient, counts);
      return counts;
    },
    enabled: status === "signed-in",
    staleTime: Infinity,
  });
  return status === "signed-in" ? (query.data?.messages ?? 0) : 0;
}

export function useInbox() {
  const { status } = useSession();
  return useInfiniteQuery({
    queryKey: messageKeys.inbox,
    queryFn: ({ pageParam }) => api.conversations.list(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: status === "signed-in",
  });
}

/** Pages newest first; each page's messages oldest first. `fetchNextPage` loads older ones. */
export function useConversation(id: string) {
  return useInfiniteQuery({
    queryKey: messageKeys.conversation(id),
    queryFn: ({ pageParam }) => api.conversations.get(id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** All loaded messages, oldest first. */
export const messagesOf = (data: InfiniteData<ConversationResponse, unknown> | undefined): DirectMessage[] =>
  data ? [...data.pages].reverse().flatMap((page) => page.messages) : [];

export function useCanMessage(userId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: messageKeys.eligibility(userId ?? ""),
    queryFn: () => api.messages.canMessage(userId!),
    enabled: !!userId && enabled,
  });
}

/** A reply, or the first message to someone (which starts the conversation). */
export function useSendMessage(target: { conversationId: string } | { to: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      "conversationId" in target ? api.conversations.reply(target.conversationId, body) : api.messages.send(target.to, body),
    onSuccess: ({ message }) => {
      addMessage(queryClient, message);
      if (!("conversationId" in target)) void queryClient.invalidateQueries({ queryKey: messageKeys.eligibility(target.to) });
    },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: DirectMessage) => api.messages.delete(message.id),
    onSuccess: (_, message) => markGone(queryClient, message.conversationId, message.id, "deleted"),
  });
}

export function useMarkConversationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.conversations.read(id),
    onMutate: (id) => patchInbox(queryClient, (rows) => rows.map((c) => (c.id === id ? { ...c, unread: 0 } : c))),
  });
}

export function useMessagingSettings() {
  return useQuery({ queryKey: messageKeys.settings, queryFn: () => api.me.messaging.get() });
}

export function useSetWhoCanMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (value: WhoCanMessage) => api.me.messaging.set(value),
    onMutate: async (value) => {
      await queryClient.cancelQueries({ queryKey: messageKeys.settings });
      const previous = queryClient.getQueryData(messageKeys.settings);
      queryClient.setQueryData(messageKeys.settings, { whoCanMessage: value });
      return { previous };
    },
    onError: (_, __, context) => queryClient.setQueryData(messageKeys.settings, context?.previous),
    onSuccess: (data) => queryClient.setQueryData(messageKeys.settings, data),
  });
}

/* ── Cache updates, shared by sending and the stream ────────────────────── */

function patchInbox(queryClient: QueryClient, update: (rows: ConversationSummary[]) => ConversationSummary[]) {
  queryClient.setQueryData<Inbox>(messageKeys.inbox, (data) => {
    if (!data) return data;
    // Treat the pages as one list, so a row can move to the top.
    const sizes = data.pages.map((p) => p.conversations.length);
    const rows = update(data.pages.flatMap((p) => p.conversations));
    sizes[0] = (sizes[0] ?? 0) + (rows.length - sizes.reduce((a, b) => a + b, 0));
    let at = 0;
    const pages = data.pages.map((page, i) => {
      const conversations = rows.slice(at, at + sizes[i]!);
      at += sizes[i]!;
      return { ...page, conversations };
    });
    return { ...data, pages };
  });
}

/** A new message: the open conversation gets it, and its inbox row moves to the top. */
function addMessage(queryClient: QueryClient, message: DirectMessage, unreadFrom?: string) {
  queryClient.setQueryData<Conversation>(messageKeys.conversation(message.conversationId), (data) => {
    if (!data || data.pages.some((p) => p.messages.some((m) => m.id === message.id))) return data;
    const [newest, ...older] = data.pages;
    return { ...data, pages: [{ ...newest!, messages: [...newest!.messages, message] }, ...older] };
  });
  const known = queryClient
    .getQueryData<Inbox>(messageKeys.inbox)
    ?.pages.some((p) => p.conversations.some((c) => c.id === message.conversationId));
  // A conversation the inbox hasn't loaded needs its other person: ask the server.
  if (!known) return void queryClient.invalidateQueries({ queryKey: messageKeys.inbox });
  patchInbox(queryClient, (rows) => {
    const row = rows.find((c) => c.id === message.conversationId)!;
    if (row.lastMessage?.id === message.id) return rows;
    const updated = {
      ...row,
      lastMessage: message,
      lastMessageAt: message.createdAt,
      unread: unreadFrom && message.senderId === unreadFrom ? row.unread + 1 : row.unread,
    };
    return [updated, ...rows.filter((c) => c.id !== row.id)];
  });
}

function markGone(queryClient: QueryClient, conversationId: string, messageId: string, state: "deleted" | "removed") {
  const gone = (m: DirectMessage) => (m.id === messageId ? { ...m, state, body: null } : m);
  queryClient.setQueryData<Conversation>(messageKeys.conversation(conversationId), (data) =>
    data && { ...data, pages: data.pages.map((p) => ({ ...p, messages: p.messages.map(gone) })) }
  );
  patchInbox(queryClient, (rows) =>
    rows.map((c) => (c.lastMessage?.id === messageId ? { ...c, lastMessage: gone(c.lastMessage) } : c))
  );
}

/**
 * One live event into the cache. `viewerId` is you; `openConversationId`
 * is the conversation on screen, whose new messages don't count as unread.
 */
export function applyStreamEvent(
  queryClient: QueryClient,
  event: StreamEvent,
  { viewerId, openConversationId }: { viewerId: string | null; openConversationId: string | null }
) {
  switch (event.type) {
    case "unread":
      return setUnreadCounts(queryClient, event.counts);
    case "message": {
      const fromOther = event.message.senderId !== viewerId;
      const counts = fromOther && event.message.conversationId !== openConversationId ? event.message.senderId : undefined;
      return addMessage(queryClient, event.message, counts);
    }
    case "message-deleted":
      return markGone(queryClient, event.conversationId, event.messageId, event.state);
    case "read":
      return patchInbox(queryClient, (rows) => rows.map((c) => (c.id === event.conversationId ? { ...c, unread: 0 } : c)));
  }
}

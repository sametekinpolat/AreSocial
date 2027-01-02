import { useEffect, useMemo, useRef } from "react";
import {
  notifyManager,
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import type {
  ConversationResponse,
  ConversationSummary,
  DirectMessage,
  InboxResponse,
  MessageEligibility,
  StreamEvent,
  UnreadCounts,
} from "@aresocial/shared/api";
import { newClientKey } from "@aresocial/shared/client-key";
import { compareMessages, leavesHole, mergeInbox, mergeMessages } from "@aresocial/shared/message-merge";
import { createMessageSender } from "@aresocial/shared/message-sender";
import type { WhoCanMessage } from "@aresocial/shared/validations/messages";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { notificationKeys } from "./use-notifications";

/**
 * Direct messages (#341): the inbox, one conversation, sending, and the
 * cache updates the live stream makes. Same API as the web (#340).
 */
export const messageKeys = {
  inbox: ["messages", "inbox"] as const,
  conversations: ["messages", "conversation"] as const,
  conversation: (id: string) => ["messages", "conversation", id] as const,
  unread: ["messages", "unread"] as const,
  /** Messages being sent to a person, and those that failed. */
  send: (userId: string) => ["messages", "send", userId] as const,
  eligibility: (userId: string) => ["messages", "can-message", userId] as const,
  settings: ["messages", "settings"] as const,
  /** What was being typed to a person when their new conversation moved to its own screen. */
  typed: (userId: string) => ["messages", "typed", userId] as const,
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

/** The live stream and `catchUpInbox` keep it current, so it never goes stale by age. */
export function useInbox() {
  const { status } = useSession();
  return useInfiniteQuery({
    queryKey: messageKeys.inbox,
    queryFn: ({ pageParam }) => api.conversations.list(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: status === "signed-in",
    staleTime: Infinity,
  });
}

/**
 * Pages newest first; each page's messages oldest first. `fetchNextPage` loads
 * older ones. The live stream and `catchUpConversation` keep it current.
 */
export function useConversation(id: string) {
  return useInfiniteQuery({
    queryKey: messageKeys.conversation(id),
    queryFn: ({ pageParam }) => api.conversations.get(id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: Infinity,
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

/** `clientKey` stays the same on every try, so a message is never stored twice (#369). */
type Outgoing = { body: string; clientKey: string };
/** `error` says why it failed; null while it's on its way. */
export type UnsentMessage = Outgoing & { id: number; createdAt: string; error: string | null };

const isLost = (error: unknown) => isApiError(error, "NETWORK");
export const messageSender = createMessageSender({
  isLost,
  isReachable: () =>
    api.me.unread().then(
      () => true,
      (error: unknown) => !isLost(error)
    ),
});

/**
 * Messages to one person (#383): a reply, or without a `conversationId` the
 * first message, which starts the conversation. `unsent` has those on their
 * way or failed, in order. They live in the query client's mutation cache, by
 * person: they outlast the screen, and signing out clears them. Without a
 * connection they wait for it, and those behind them too (#539).
 */
export function useOutbox(to: string, conversationId: string | null) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutations = queryClient.getMutationCache();
  const mutationKey = messageKeys.send(to);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  /** The mutation of one message; none after signing out, which clears them all. */
  const mutationOf = (sent: Outgoing) => mutations.find({ mutationKey, predicate: (m) => m.state.variables === sent });
  const { mutate } = useMutation({
    mutationKey,
    // One at a time, so they arrive in the order they were written.
    scope: { id: mutationKey.join(":") },
    // A failed message stays until it is retried or removed.
    gcTime: Infinity,
    mutationFn: (outgoing: Outgoing) => {
      const { body, clientKey } = outgoing;
      return messageSender.send(
        clientKey,
        () => (conversationId ? api.conversations.reply(conversationId, body, clientKey) : api.messages.send(to, body, clientKey)),
        () => !!mutationOf(outgoing)
      );
    },
    // Here and not in `mutate`, whose callbacks run only for the latest message and while the screen is open.
    onSuccess: ({ message }, sent) => {
      const mutation = mutationOf(sent);
      if (!mutation) return;
      addMessage(queryClient, message);
      // Only once the chat has been told about the message, so it never disappears in between.
      notifyManager.schedule(() => mutations.remove(mutation));
      if (conversationId) return;
      const queryKey = messageKeys.eligibility(to);
      queryClient.setQueryData<MessageEligibility>(queryKey, (data) => data && { ...data, conversationId: message.conversationId });
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error, sent) => {
      if (!mutationOf(sent)) return;
      // On screen the message itself says why.
      if (!mounted.current) toast(errorMessage(error), "danger");
      // Maybe you can't write to them any more: then the composer says why.
      if (isApiError(error, "FORBIDDEN")) {
        void queryClient.invalidateQueries({
          queryKey: conversationId ? messageKeys.conversation(conversationId) : messageKeys.eligibility(to),
        });
      }
    },
  });
  const unsent = useMutationState({
    // One that arrived stays until it's removed above.
    filters: { mutationKey, predicate: ({ state }) => state.status !== "idle" },
    select: ({ mutationId, state }): UnsentMessage => ({
      id: mutationId,
      ...(state.variables as Outgoing),
      createdAt: new Date(state.submittedAt).toISOString(),
      error: state.status === "error" ? errorMessage(state.error) : null,
    }),
  });

  const send = (body: string) => mutate({ body, clientKey: newClientKey() });
  /** False when it's already gone, like on a second tap. */
  const remove = ({ id }: UnsentMessage) => {
    const mutation = mutations.find({ mutationKey, predicate: (m) => m.mutationId === id });
    if (mutation) mutations.remove(mutation);
    // One that waited for the connection lets those behind it go on.
    messageSender.wake();
    return !!mutation;
  };
  /** Sends a failed message again, after those already waiting. */
  const retry = (item: UnsentMessage) => {
    if (remove(item)) mutate({ body: item.body, clientKey: item.clientKey });
  };
  return { unsent, send, retry, remove };
}

/**
 * The text of a new conversation's box, for its own screen (#539). In the
 * query client, so signing out clears it. Leaving for another screen keeps nothing.
 */
export function useKeptText(to: string) {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const queryKey = messageKeys.typed(to);
    return {
      keep(text: string) {
        const started = queryClient.getQueryData<MessageEligibility>(messageKeys.eligibility(to))?.conversationId;
        if (text && started) queryClient.setQueryData(queryKey, text);
      },
      peek: () => queryClient.getQueryData<string>(queryKey) ?? "",
      clear: () => queryClient.removeQueries({ queryKey, exact: true }),
    };
  }, [queryClient, to]);
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (message: DirectMessage) => api.messages.delete(message.id),
    onSuccess: (_, message) => markGone(queryClient, message.conversationId, message.id, "deleted"),
    onError: (error) => toast(errorMessage(error), "danger"),
  });
}

/** Marks a conversation read up to a message: the newest one loaded with nothing missing before it (#377). */
export function useMarkConversationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (upTo: DirectMessage) => api.conversations.read(upTo.conversationId, upTo.id),
    onMutate: (upTo) =>
      patchInbox(queryClient, (rows) =>
        rows.map((c) =>
          c.id === upTo.conversationId && (!c.lastMessage || compareMessages(c.lastMessage, upTo) <= 0) ? { ...c, unread: 0 } : c
        )
      ),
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

/** Waits until the query isn't loading (any page): what it loads replaces what the cache got meanwhile. */
async function settled(queryClient: QueryClient, queryKey: QueryKey) {
  const query = queryClient.getQueryCache().find({ queryKey });
  while (query?.state.fetchStatus === "fetching" && query.promise) await query.promise.catch(() => {});
}

/** Updates cached data now, and again after a load that is under way. `update` must be safe to repeat. */
function patch<T>(queryClient: QueryClient, queryKey: QueryKey, update: (data: T | undefined) => T | undefined) {
  queryClient.setQueryData<T>(queryKey, update);
  if (queryClient.getQueryState(queryKey)?.fetchStatus !== "fetching") return;
  void settled(queryClient, queryKey).then(() => queryClient.setQueryData<T>(queryKey, update));
}

function patchInbox(queryClient: QueryClient, update: (rows: ConversationSummary[]) => ConversationSummary[]) {
  patch<Inbox>(queryClient, messageKeys.inbox, (data) => {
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
  patch<Conversation>(queryClient, messageKeys.conversation(message.conversationId), (data) => {
    if (!data || data.pages.some((p) => p.messages.some((m) => m.id === message.id))) return data;
    const [newest, ...older] = data.pages;
    return { ...data, pages: [{ ...newest!, messages: mergeMessages(newest!.messages, [message]) }, ...older] };
  });
  const known = queryClient
    .getQueryData<Inbox>(messageKeys.inbox)
    ?.pages.some((p) => p.conversations.some((c) => c.id === message.conversationId));
  // A conversation the inbox hasn't loaded needs its other person: ask the server.
  if (!known) return void catchUpInbox(queryClient).catch(() => {});
  patchInbox(queryClient, (rows) => {
    const row = rows.find((c) => c.id === message.conversationId);
    if (!row || (row.lastMessage && compareMessages(message, row.lastMessage) <= 0)) return rows;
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
  patch<Conversation>(queryClient, messageKeys.conversation(conversationId), (data) =>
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

/* ── Catching up after a gap in the stream (#378) ───────────────────────── */

/**
 * Loads the conversation's newest page and merges it into what is loaded by
 * then, as one page. `synced` gives the newest message with nothing missing
 * before it. When more than a page was missed, the list starts over from the
 * new page: older messages load again on scrolling up.
 */
export async function catchUpConversation(queryClient: QueryClient, id: string, synced: () => DirectMessage | null) {
  const queryKey = messageKeys.conversation(id);
  const page = await api.conversations.get(id);
  await settled(queryClient, queryKey);
  const newest = page.messages.at(-1);
  const startOver = leavesHole(synced(), page);
  queryClient.setQueryData<Conversation>(queryKey, (data) => {
    if (!data) return data;
    const loaded = messagesOf(data);
    const kept = startOver ? loaded.filter((m) => compareMessages(m, newest!) > 0) : loaded;
    const nextCursor = startOver ? page.nextCursor : data.pages.at(-1)!.nextCursor;
    return { pages: [{ ...page, messages: mergeMessages(kept, page.messages), nextCursor }], pageParams: [undefined] };
  });
  return { messages: page.messages, newest, startOver };
}

/** Loads the inbox's first page and merges it, keeping the rows loaded further down. Without a loaded inbox, nothing. */
export async function catchUpInbox(queryClient: QueryClient) {
  const queryKey = messageKeys.inbox;
  // Not on screen: it loads again when it's opened.
  queryClient.removeQueries({ queryKey, type: "inactive" });
  await settled(queryClient, queryKey);
  let before = queryClient.getQueryData<Inbox>(queryKey);
  if (!before) return;
  let page = await api.conversations.list();
  await settled(queryClient, queryKey);
  // A change that came in meanwhile may not be in this page: load it again, within reason.
  for (let tries = 0; before !== queryClient.getQueryData<Inbox>(queryKey) && tries < 2; tries++) {
    before = queryClient.getQueryData<Inbox>(queryKey);
    page = await api.conversations.list();
    await settled(queryClient, queryKey);
  }
  queryClient.setQueryData<Inbox>(queryKey, (data) => {
    if (!data) return data;
    const { list, cursor } = mergeInbox(
      { list: data.pages.flatMap((p) => p.conversations), cursor: data.pages.at(-1)!.nextCursor },
      page
    );
    return { pages: [{ conversations: list, nextCursor: cursor }], pageParams: [undefined] };
  });
}

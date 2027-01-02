"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { MessageCircle } from "lucide-react";
import type { ConversationSummary, InboxResponse, StreamEvent } from "@aresocial/shared/api";
import { loadInboxAction } from "@/actions/messages";
import { useCatchUp, useStreamEvents } from "@/components/realtime-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RelativeTime } from "@/components/ui/relative-time";
import { personName } from "@aresocial/shared/message-format";
import { mergeInbox } from "@aresocial/shared/message-merge";
import { toast } from "@/components/ui/toast";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { UserBadge } from "@/components/ui/user-badge";
import { useSend } from "@/hooks/use-send";
import { previewOf } from "./message-parts";

/**
 * Messages (#340): the inbox and the open conversation. Desktop shows both
 * side by side; phones show one at a time, the inbox on `/messages` and the
 * conversation (with a back arrow) on `/messages/{id}`.
 * The frame shows at once; `inbox` (an `Inbox`) and the conversation load inside it.
 */
export function MessagesShell({ inbox, children }: { inbox: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const inConversation = pathname !== "/messages";
  return (
    <div className="mx-auto flex h-[calc(100dvh-3.5rem-var(--bottombar-h)-var(--safe-bottom)-var(--notice-h))] max-w-6xl max-md:-mb-6 md:h-[calc(100dvh-4rem-var(--notice-h))] md:-mb-10 md:px-4 md:py-4">
      <div className="flex min-h-0 w-full overflow-hidden md:rounded-card md:border md:border-line md:bg-surface">
        <section
          aria-label="Conversations"
          className={cn(
            "flex min-h-0 w-full flex-col md:w-80 md:shrink-0 md:border-r md:border-line lg:w-96",
            inConversation && "max-md:hidden"
          )}
        >
          <InboxHeader />
          {inbox}
        </section>
        <section className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !inConversation && "max-md:hidden")}>
          {children}
        </section>
      </div>
    </div>
  );
}

export function InboxHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center border-b border-line px-4">
      <h1 className="font-display text-lg font-bold">Messages</h1>
    </header>
  );
}

/** The conversation list, under `InboxHeader`. `viewer` and `open` are for the styleguide; pages take them from the session and the address. */
export function Inbox({ initial, viewer, open }: { initial: InboxResponse; viewer?: string; open?: string }) {
  const { data: session } = useSession();
  const viewerId = viewer ?? session?.user?.id ?? null;
  const pathname = usePathname();
  const openId = open ?? (pathname.startsWith("/messages/") ? pathname.split("/")[2] : null);

  // Server data wins whenever the layout re-renders (a block, a refresh).
  const [state, setState] = useState({ initial, list: initial.conversations, cursor: initial.nextCursor });
  let { list, cursor } = state;
  if (state.initial !== initial) {
    list = initial.conversations;
    cursor = initial.nextCursor;
    setState({ initial, list, cursor });
  }
  const setList = (update: (list: ConversationSummary[]) => ConversationSummary[]) =>
    setState((s) => ({ ...s, list: update(s.list) }));
  const [loading, send] = useSend();

  // After a gap in the live stream (#377), or for a conversation not listed yet.
  const events = useRef(0);
  const catchUp = useCatchUp(async () => {
    const before = events.current;
    // useCatchUp catches a failed request and tries again.
    // eslint-disable-next-line no-restricted-syntax -- see above
    let result = await loadInboxAction();
    // An event that came in meanwhile may not be in this page: load it again, within reason.
    for (let seen = before, tries = 0; seen !== events.current && tries < 2; tries++) {
      seen = events.current;
      // eslint-disable-next-line no-restricted-syntax -- see above
      result = await loadInboxAction();
    }
    if (result.ok) setState((s) => ({ ...s, ...mergeInbox(s, result.data) }));
  });

  useStreamEvents((event: StreamEvent) => {
    if (event.type !== "unread") events.current++;
    if (event.type === "message") {
      const { message } = event;
      const known = list.some((c) => c.id === message.conversationId);
      // A new conversation: its row needs the other person, so ask the server.
      if (!known) return catchUp();
      setList((rows) => {
        const row = rows.find((c) => c.id === message.conversationId)!;
        const fromOther = message.senderId !== viewerId;
        const updated: ConversationSummary = {
          ...row,
          lastMessage: message,
          lastMessageAt: message.createdAt,
          unread: fromOther && message.conversationId !== openId ? row.unread + 1 : row.unread,
        };
        return [updated, ...rows.filter((c) => c.id !== row.id)];
      });
    } else if (event.type === "read") {
      setList((rows) => rows.map((c) => (c.id === event.conversationId ? { ...c, unread: 0 } : c)));
    } else if (event.type === "message-deleted") {
      setList((rows) =>
        rows.map((c) =>
          c.lastMessage?.id === event.messageId
            ? { ...c, lastMessage: { ...c.lastMessage, state: event.state, body: null } }
            : c
        )
      );
    }
  });

  const loadMore = () =>
    send(async () => {
      if (!cursor) return;
      const result = await callAction(() => loadInboxAction(cursor));
      if (!result.ok) return void toast.error(result.error);
      setState((s) => ({
        ...s,
        list: [...s.list, ...result.data.conversations.filter((c) => !s.list.some((o) => o.id === c.id))],
        cursor: result.data.nextCursor,
      }));
    });

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {list.length === 0 ? (
        <div className="p-4">
          <EmptyState
            size="sm"
            icon={<MessageCircle />}
            title="No messages yet"
            description="Start a conversation from someone's profile with the Message button."
          />
        </div>
      ) : (
        <ul>
          {list.map((c) => {
            const name = personName(c.other);
            return (
              // The whole row opens the conversation; the staff badge above it stays tappable.
              <li
                key={c.id}
                className={cn(
                  "relative flex items-center gap-3 border-b border-line/60 px-4 py-3 transition-colors hover:bg-surface-2",
                  c.id === openId && "bg-tint-softer"
                )}
              >
                <Link
                  href={`/messages/${c.id}`}
                  aria-current={c.id === openId ? "page" : undefined}
                  aria-label={`${name}${c.unread > 0 ? `, ${c.unread} unread` : ""}`}
                  className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                />
                <Avatar name={c.other.handle} src={c.other.image} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span className={cn("truncate text-sm font-semibold", c.other.deleted && "text-fg-muted")}>{name}</span>
                      {c.other.badge && <UserBadge badge={c.other.badge} className="relative z-10" />}
                    </span>
                    <RelativeTime date={c.lastMessageAt} className="shrink-0 text-xs text-fg-subtle" />
                  </span>
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-sm",
                        c.unread > 0 ? "font-semibold text-fg" : "text-fg-muted",
                        c.lastMessage?.state !== "visible" && "italic"
                      )}
                    >
                      {previewOf(c.lastMessage, viewerId)}
                    </span>
                    {c.unread > 0 && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-up" />}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {cursor && (
        <div className="p-3 text-center">
          <Button variant="ghost" size="sm" onClick={loadMore} disabled={loading}>
            {loading ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}

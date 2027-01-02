"use client";

import { Fragment, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Ban, Copy, Flag, MoreHorizontal, RotateCcw, Send, Trash2, User, X, type LucideIcon } from "lucide-react";
import type { ConversationResponse, DirectMessage, MessageEligibility, MessagePerson, StreamEvent } from "@aresocial/shared/api";
import { HIDDEN_MESSAGE_NOTE, messageActions, personName, senderName } from "@aresocial/shared/message-format";
import { deliveries, FAILED_LABEL, WAITING_LABEL, type Delivery } from "@aresocial/shared/message-sender";
import { MESSAGE_LIMITS } from "@aresocial/shared/validations/messages";
import {
  deleteMessageAction,
  loadConversationAction,
  markConversationReadAction,
  replyAction,
  sendMessageAction,
} from "@/actions/messages";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { useCatchUp, useRealtime, useStreamEvents } from "@/components/realtime-provider";
import { ReportSheet } from "@/components/reports/report-sheet";
import { Button } from "@/components/ui/button";
import { CharCountAnnouncement } from "@/components/ui/char-count";
import { FocusMenu, FocusMenuItem } from "@/components/ui/focus-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InlineAlert } from "@/components/ui/inline-alert";
import { ReloadButton } from "@/components/ui/reload-button";
import { RetryAlert } from "@/components/ui/retry-alert";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useAutoHeight } from "@/hooks/use-auto-height";
import { useBlock } from "@/hooks/use-block";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useSend } from "@/hooks/use-send";
import { compareMessages, leavesHole, mergeMessages, stillUnsent } from "@aresocial/shared/message-merge";
import { callAction } from "@/lib/call-action";
import {
  claimOutbox,
  EMPTY_OUTBOX,
  keepTyped,
  messageSender,
  outboxOf,
  removeUnsent,
  retryUnsent,
  SendError,
  sendMessage,
  subscribeOutbox,
  takeSent,
  takeTyped,
  type UnsentMessage,
} from "@/lib/messages/outbox";
import { cn } from "@/lib/utils";
import { useViewerClock } from "@/components/viewer-clock";
import { MessageText, PersonLine, goneLabel, newDay, timeLabel } from "./message-parts";
import { NewMessagesRegion, useMessageAnnouncer } from "./new-messages-region";

/**
 * One conversation (#340): the other person, the messages (older ones load
 * as you scroll up, new ones arrive over the live stream, and after a gap in
 * the stream the newest page is loaded again) and the composer.
 * Without an `id` it's a conversation about to start, from a profile's
 * Message button: the first message creates it.
 */

/** Within this many pixels of the bottom, new messages keep the view scrolled down. */
const STICK_PX = 120;
/**
 * The newest message each conversation has shown in this tab. After Back a
 * chat starts from an old copy (#379): what was shown since isn't new (#424).
 */
const shownUpTo = new Map<string, DirectMessage>();
const LONG_PRESS_MS = 500;
/** A finger that moves less than this is still holding. */
const LONG_PRESS_SLOP_PX = 10;

export function ConversationView({
  conversation,
  viewer,
}: {
  conversation: Omit<ConversationResponse, "id"> & { id: string | null };
  /** For the styleguide; pages take it from the session. */
  viewer?: string;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const viewerId = viewer ?? session?.user?.id ?? null;
  const { id, other } = conversation;

  const [loaded, setMessages] = useState<DirectMessage[]>(conversation.messages);
  const [cursor, setCursor] = useState(conversation.nextCursor);
  // Taken again after a gap (a block meanwhile); new server data wins.
  const [eligibility, setEligibility] = useState({ conversation, canSend: conversation.canSend });
  let { canSend } = eligibility;
  if (eligibility.conversation !== conversation) {
    canSend = conversation.canSend;
    setEligibility({ conversation, canSend });
  }
  const outbox = useSyncExternalStore(
    subscribeOutbox,
    () => outboxOf(other.id),
    () => EMPTY_OUTBOX
  );
  // A conversation about to start shows what arrived until it moves to its address.
  const messages = id ? loaded : outbox.sent;
  const pending = useMemo(() => stillUnsent(outbox.unsent, messages), [outbox.unsent, messages]);
  const waiting = useSyncExternalStore(messageSender.subscribe, messageSender.waiting, messageSender.waiting);
  const delivery = deliveries(pending, waiting);
  const [loadingOlder, sendLoadOlder] = useSend();
  const [olderError, setOlderError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  /** Set before a change that should keep the view where it is (older messages added above). */
  const keepOffset = useRef<number | null>(null);
  const stick = useRef(true);
  const { timeZone, now } = useViewerClock();

  /* ── Read ── */
  /**
   * The newest message with nothing missing before it (#377). Only up to here
   * is it read: a live message or your own reply can be newer than messages
   * missed in a gap, so those move it only when nothing was missed.
   */
  const synced = useRef<DirectMessage | null>(conversation.messages.at(-1) ?? null);
  /** The gap count when the newest page was last loaded. */
  const syncedAtGap = useRef(-1);
  /** The last live message, which may arrive while that page is still loading. */
  const lastLive = useRef<{ message: DirectMessage; gap: number } | null>(null);
  const { gapCount } = useRealtime();
  const advance = (message: DirectMessage | undefined) => {
    if (message && (!synced.current || compareMessages(message, synced.current) > 0)) synced.current = message;
    noteShown();
  };
  const noteShown = () => {
    const shown = id && shownUpTo.get(id);
    if (id && synced.current && (!shown || compareMessages(synced.current, shown) > 0)) shownUpTo.set(id, synced.current);
  };

  /* ── Screen readers ── */
  const { spoken, hear, drop } = useMessageAnnouncer();
  const hearLive = (message: DirectMessage) => {
    if (message.senderId === other.id) hear([message]);
  };
  /** Of a loaded page: the messages that weren't shown before, and those gone since. Call it before `advance`. */
  const hearPage = (page: DirectMessage[]) => {
    const shown = id && shownUpTo.get(id);
    hear(page.filter((m) => m.senderId === other.id && (m.state !== "visible" || !shown || compareMessages(m, shown) > 0)));
  };

  const readTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const markedUpTo = useRef<string | null>(null);
  /** False once the reader has left: a catch-up that finishes later must not mark it read. */
  const onScreen = useRef(false);
  const markRead = () => {
    if (!id || !onScreen.current) return;
    clearTimeout(readTimer.current);
    readTimer.current = setTimeout(async () => {
      const upTo = synced.current?.id;
      if (!upTo || upTo === markedUpTo.current || document.visibilityState !== "visible") return;
      try {
        // eslint-disable-next-line no-restricted-syntax -- caught below
        await markConversationReadAction(id, upTo);
        markedUpTo.current = upTo;
      } catch {
        // Offline: stays unread until the next catch-up.
      }
    }, 400);
  };
  useEffect(() => {
    onScreen.current = true;
    noteShown();
    markRead();
    const onVisible = () => markRead();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      onScreen.current = false;
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(readTimer.current);
    };
    // Once per conversation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /* ── Live ── */
  /** Goes up when the list is replaced, so a load of older messages for the old list is dropped. */
  const replaced = useRef(0);
  /** Still the page this chat opened with. After Back that is an old copy (#379). */
  const asOpened = useRef(true);
  const catchUp = useCatchUp(async () => {
    if (!id) return;
    const gap = gapCount();
    // eslint-disable-next-line no-restricted-syntax -- useCatchUp catches it and tries again
    const result = await loadConversationAction(id);
    if (!result.ok) return;
    const page = result.data;
    const newest = page.messages.at(-1);
    const hole = leavesHole(synced.current, page);
    if (newest && (hole || asOpened.current)) {
      // More than a page was missed, or older messages here may have been deleted since: start over
      // from this page, and scroll up for the rest.
      replaced.current++;
      if (hole) stick.current = true;
      setMessages((list) => mergeMessages(list.filter((m) => compareMessages(m, newest) > 0), page.messages));
      setCursor(page.nextCursor);
      setOlderError(null);
    } else {
      setMessages((list) => mergeMessages(list, page.messages));
    }
    setEligibility((prev) => ({ ...prev, canSend: page.canSend }));
    asOpened.current = false;
    hearPage(page.messages);
    advance(newest);
    syncedAtGap.current = gap;
    if (lastLive.current?.gap === gap && gap === gapCount()) advance(lastLive.current.message);
    markRead();
  });
  useStreamEvents((event: StreamEvent) => {
    if (event.type === "message" && event.message.conversationId === id) {
      setMessages((list) => mergeMessages(list, [event.message]));
      hearLive(event.message);
      lastLive.current = { message: event.message, gap: gapCount() };
      if (syncedAtGap.current === gapCount()) advance(event.message);
      if (event.message.senderId !== viewerId) markRead();
    } else if (event.type === "message-deleted" && event.conversationId === id) {
      drop(event.messageId);
      setMessages((list) => list.map((m) => (m.id === event.messageId ? { ...m, state: event.state, body: null } : m)));
    }
  });

  /* ── Scrolling ── */
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (keepOffset.current !== null) {
      el.scrollTop = el.scrollHeight - keepOffset.current;
      keepOffset.current = null;
    } else if (stick.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, pending, timeZone]);

  // The newest message stays in view when the list gets shorter, such as below the connection bar (#604).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const onScroll = () => {
    const el = scroller.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_PX;
  };

  const loadOlder = useCallback(() => {
    if (!id || !cursor) return;
    sendLoadOlder(async () => {
      const list = replaced.current;
      const result = await callAction(() => loadConversationAction(id, cursor));
      if (list !== replaced.current) return;
      if (!result.ok) return setOlderError(result.error);
      setOlderError(null);
      asOpened.current = false;
      const el = scroller.current;
      keepOffset.current = el ? el.scrollHeight - el.scrollTop : null;
      setMessages((list) => [...result.data.messages.filter((m) => !list.some((o) => o.id === m.id)), ...list]);
      setCursor(result.data.nextCursor);
    });
  }, [id, cursor, sendLoadOlder]);

  useEffect(() => {
    const sentinel = top.current;
    // After an error, "Try again" loads them: the top is still in view, so this would ask without end.
    if (!cursor || !sentinel || loadingOlder || olderError) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) loadOlder();
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [cursor, loadingOlder, olderError, loadOlder]);

  /* ── Sending ── */
  useEffect(() => {
    if (viewerId) claimOutbox(viewerId);
  }, [viewerId]);
  useEffect(() => {
    if (id) return takeSent(other.id, (sent) => setMessages((list) => mergeMessages(list, sent)));
  }, [id, other.id]);

  // It arrived, though its answer got lost (#369): nothing left to retry.
  useEffect(() => {
    for (const m of outbox.unsent) if (m.error !== null && !pending.includes(m)) removeUnsent(other.id, m.clientKey);
  }, [outbox.unsent, pending, other.id]);

  // The first message created the conversation: move to its address.
  const created = id ? undefined : outbox.sent[0]?.conversationId;
  useEffect(() => {
    if (!created) return;
    router.replace(`/messages/${created}`);
    router.refresh();
  }, [created, router]);

  async function deliver(body: string, clientKey: string) {
    const result = await callAction(() => (id ? replyAction(id, body, clientKey) : sendMessageAction(other.id, body, clientKey)));
    if (result.ok) return result.data;
    // Refused: maybe you can't write to them any more, and then the composer says why.
    if (!("requestFailed" in result)) catchUp();
    // On screen the message itself says why.
    if (!onScreen.current) toast.error(result.error);
    throw new SendError(result.error);
  }

  const send = (body: string) => {
    stick.current = true;
    sendMessage(other.id, body, deliver);
  };
  const retry = (item: UnsentMessage) => {
    stick.current = true;
    retryUnsent(other.id, item, deliver);
  };

  /* ── Render ── */
  // Sent and still-sending messages, in order, for the day separators.
  const dates = [...messages.map((m) => m.createdAt), ...pending.map((p) => p.createdAt)];
  const day = (i: number) => {
    const label = newDay(dates, i, now, timeZone);
    return (
      label && (
        <li className="py-2 text-center text-xs font-semibold text-fg-subtle" role="separator">
          {label}
        </li>
      )
    );
  };

  return (
    <>
      <ConversationHeader other={other} />
      <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-5">
        <div ref={top} aria-hidden className="h-px" />
        {loadingOlder && <p className="py-2 text-center text-xs text-fg-subtle">Loading older messages…</p>}
        {olderError && !loadingOlder && <RetryAlert onRetry={loadOlder}>{olderError}</RetryAlert>}
        {messages.length === 0 && pending.length === 0 && (
          <p className="py-10 text-center text-sm text-fg-muted">
            {canSend.allowed ? "Say hello to start the conversation." : "No messages yet."}
          </p>
        )}
        <ol aria-label="Messages" className="flex flex-col gap-1">
          {messages.map((m, i) => (
            <Fragment key={m.id}>
              {day(i)}
              <MessageBubble message={m} mine={m.senderId === viewerId} other={other} />
            </Fragment>
          ))}
          {pending.map((p, i) => (
            <Fragment key={p.clientKey}>
              {day(messages.length + i)}
              <UnsentBubble
                item={p}
                delivery={delivery[i]!}
                onRetry={() => retry(p)}
                onRemove={() => removeUnsent(other.id, p.clientKey)}
              />
            </Fragment>
          ))}
        </ol>
      </div>
      <NewMessagesRegion spoken={spoken} other={other} />
      <Composer to={other.id} starting={!id} canSend={canSend} onSend={send} />
    </>
  );
}

/* ── Header ──────────────────────────────────────────────────────────────── */

function ConversationHeader({ other }: { other: MessagePerson }) {
  const [reporting, setReporting] = useState(false);
  const { block, isPending } = useBlock(other.id, other.handle);
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line px-2 md:px-4">
      <Button asChild variant="ghost" size="icon-sm" className="md:hidden">
        <Link href="/messages" aria-label="Back to messages">
          <ArrowLeft />
        </Link>
      </Button>
      <PersonLine person={other} size="sm" link className="min-w-0 flex-1" />
      {!other.deleted && (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Conversation options">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {other.username && (
                <DropdownMenuItem asChild>
                  <Link href={`/u/${other.username}`}>
                    <User /> View profile
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={block} disabled={isPending}>
                <Ban /> Block u/{other.handle}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setReporting(true)}>
                <Flag /> Report u/{other.handle}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ReportSheet
            open={reporting}
            onOpenChange={setReporting}
            target={{ kind: "user", userId: other.id }}
            subject={`u/${other.handle}`}
          />
        </>
      )}
    </header>
  );
}

/* ── One message ─────────────────────────────────────────────────────────── */

type MenuEntry = { icon: LucideIcon; label: string; variant: "default" | "destructive"; run: () => void };

const bubbleClassName = (mine: boolean) =>
  cn("rounded-2xl px-3.5 py-2 text-sm", mine ? "rounded-br-md bg-tint text-tint-fg" : "rounded-bl-md bg-surface-2 text-fg");

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  } catch {
    toast.error("Couldn't copy the message.");
  }
}

/** A bubble with its menu, if it has any `entries`: the ⋯ button, and holding it on touch screens. */
function BubbleRow({
  mine,
  sender,
  entries,
  label,
  content,
  footer,
  focusRef,
  children,
}: {
  mine: boolean;
  /** Read before the message; nothing on screen says it. */
  sender: string;
  entries: MenuEntry[];
  /** For the ⋯ button. */
  label: string;
  /** The bubble; `copy` is the one in focus, where the blurred chat mustn't show through. */
  content: (copy: boolean) => React.ReactNode;
  footer?: React.ReactNode;
  /** Focuses this message again, for the sheets its menu opens (`children`). */
  focusRef?: React.Ref<() => void>;
  children?: React.ReactNode;
}) {
  /** The menu on touch screens. */
  const [focused, setFocused] = useState(false);
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const row = useRef<HTMLLIElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const options = useRef<HTMLButtonElement>(null);
  const optionsFocused = useRef(false);
  const phone = useMediaQuery("(pointer: coarse)");
  const any = entries.length > 0;
  const openFocus = () => setFocused(true);

  /** After a menu or sheet: back to this message's button, or to the message when it has none any more. */
  const focus = () => (options.current ?? row.current)?.focus({ preventScroll: true });
  useImperativeHandle(focusRef, () => focus);
  // Deleted while its button had focus: the button is gone.
  useLayoutEffect(() => {
    if (any || !optionsFocused.current) return;
    optionsFocused.current = false;
    row.current?.focus({ preventScroll: true });
  }, [any]);

  // Phones: a long press also opens the message's menu.
  const release = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => release, []);
  const touch = {
    onPointerDown: (e: React.PointerEvent) => {
      release();
      // A second finger is a pinch, and a link has the browser's own menu.
      if (e.pointerType !== "touch" || !e.isPrimary || !any || (e.target as Element).closest("a")) return;
      press.current = { timer: setTimeout(openFocus, LONG_PRESS_MS), x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const from = press.current;
      if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > LONG_PRESS_SLOP_PX) release();
    },
    onPointerUp: release,
    onPointerCancel: release,
  };

  /** Always in sight on a touch screen, which can't hover. */
  const optionsButton = (
    <Button
      ref={options}
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 any-pointer-coarse:opacity-100"
      onFocus={() => (optionsFocused.current = true)}
      onBlur={() => (optionsFocused.current = false)}
      {...(phone && { onClick: openFocus, "aria-haspopup": "dialog" as const, "aria-expanded": focused })}
    >
      <MoreHorizontal />
    </Button>
  );

  return (
    <li ref={row} tabIndex={-1} className="group relative rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
      {/* Outside the bubble and not selectable, so a copied message comes without it. */}
      <span className="sr-only select-none">{sender}: </span>
      <div className={cn("flex items-center gap-1", mine ? "flex-row-reverse" : "flex-row")}>
        {/* Touch: holding opens the menu, so it doesn't select text. Copy takes the whole message. Links keep the browser's menu. */}
        <div
          {...touch}
          ref={bubble}
          className={cn(
            "max-w-[80%] select-text",
            any &&
              "pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none] pointer-coarse:[&_a]:[-webkit-touch-callout:default]"
          )}
        >
          {content(false)}
        </div>
        {any &&
          (phone ? (
            optionsButton
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>{optionsButton}</DropdownMenuTrigger>
              <DropdownMenuContent align={mine ? "end" : "start"}>
                {entries.map(({ icon: Icon, label, variant, run }) => (
                  <DropdownMenuItem key={label} variant={variant} onClick={run}>
                    <Icon /> {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ))}
      </div>
      {footer}
      {focused && any && (
        <FocusMenu
          onClose={() => setFocused(false)}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            focus();
          }}
          label="Message options"
          anchor={bubble}
          item={content(true)}
          align={mine ? "end" : "start"}
        >
          {entries.map(({ icon: Icon, label, variant, run }) => (
            <FocusMenuItem
              key={label}
              variant={variant}
              onClick={() => {
                setFocused(false);
                run();
              }}
            >
              <Icon /> {label}
            </FocusMenuItem>
          ))}
        </FocusMenu>
      )}
      {children}
    </li>
  );
}

function MessageBubble({ message, mine, other }: { message: DirectMessage; mine: boolean; other: MessagePerson }) {
  const [confirming, setConfirming] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [deleting, sendDelete] = useSend();
  const focusMessage = useRef<() => void>(null);
  const returnFocus = (e: Event) => {
    e.preventDefault();
    focusMessage.current?.();
  };
  const visible = message.state === "visible";
  const { timeZone } = useViewerClock();
  const actions = messageActions(message.state, mine);
  const person = personName(other);

  const remove = () =>
    sendDelete(async () => {
      const result = await callAction(() => deleteMessageAction(message.id));
      if (!result.ok) return void toast.error(result.error);
      setConfirming(false);
    });

  const entries: MenuEntry[] = [
    actions.copy && { icon: Copy, label: "Copy text", variant: "default" as const, run: () => void copyText(message.body ?? "") },
    actions.delete && { icon: Trash2, label: "Delete", variant: "destructive" as const, run: () => setConfirming(true) },
    actions.report && { icon: Flag, label: "Report message", variant: "destructive" as const, run: () => setReporting(true) },
  ].filter((entry) => entry !== false);

  return (
    <BubbleRow
      mine={mine}
      sender={senderName(mine, other)}
      entries={entries}
      label={`Message options: ${mine ? "your message" : `from ${person}`}, ${timeLabel(message.createdAt, timeZone)}`}
      content={(copy) => (
        <div
          className={cn(
            bubbleClassName(mine),
            !visible && "italic text-fg-subtle ring-1 ring-inset ring-line",
            !visible && (copy ? "bg-surface" : "bg-transparent")
          )}
        >
          {visible ? <MessageText text={message.body ?? ""} /> : <p>{goneLabel(message.state)}</p>}
          <time dateTime={message.createdAt} className={cn("mt-0.5 block text-[11px]", mine ? "text-right" : "text-fg-subtle")}>
            {timeLabel(message.createdAt, timeZone)}
          </time>
        </div>
      )}
      focusRef={focusMessage}
    >
      {mine ? (
        <ConfirmSheet
          open={confirming}
          onOpenChange={setConfirming}
          title="Delete this message?"
          description="It disappears for both of you and shows as “Message deleted”."
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          pending={deleting}
          onConfirm={remove}
          onCloseAutoFocus={returnFocus}
        />
      ) : (
        <ReportSheet
          open={reporting}
          onOpenChange={setReporting}
          onCloseAutoFocus={returnFocus}
          target={{ kind: "message", messageId: message.id }}
          subject={`this message from ${person}`}
          note={visible ? undefined : HIDDEN_MESSAGE_NOTE}
        />
      )}
    </BubbleRow>
  );
}

/** A message on its way, waiting for the connection, or refused (#539). */
function UnsentBubble({
  item,
  delivery,
  onRetry,
  onRemove,
}: {
  item: UnsentMessage;
  delivery: Delivery;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const removeButton = (
    <button
      type="button"
      onClick={onRemove}
      aria-label="Remove unsent message"
      className="flex items-center gap-1 text-fg-muted hover:underline"
    >
      <X className="size-3" /> Remove
    </button>
  );
  return (
    <BubbleRow
      mine
      sender="You"
      entries={[{ icon: Copy, label: "Copy text", variant: "default", run: () => void copyText(item.body) }]}
      label={`Message options: your unsent message, ${timeLabel(item.createdAt)}`}
      content={(copy) => (
        <div className={cn(bubbleClassName(true), !copy && delivery === "sending" && "opacity-70")}>
          <MessageText text={item.body} />
        </div>
      )}
      footer={
        <div className="mt-0.5 flex flex-col items-end gap-0.5 text-right text-xs">
          {delivery === "failed" ? (
            <>
              <p role="alert" className="max-w-[80%] font-semibold text-danger">
                {FAILED_LABEL} {item.error}
                <ReloadButton message={item.error} />
              </p>
              <div className="flex items-center gap-4 font-semibold">
                <button type="button" onClick={onRetry} className="flex items-center gap-1 text-danger hover:underline">
                  <RotateCcw className="size-3" /> Retry
                </button>
                {removeButton}
              </div>
            </>
          ) : delivery === "waiting" ? (
            <div className="flex items-center gap-4">
              <p role="status" className="text-fg-subtle">
                {WAITING_LABEL}
              </p>
              <span className="font-semibold">{removeButton}</span>
            </div>
          ) : (
            <span className="text-fg-subtle">Sending…</span>
          )}
        </div>
      }
    />
  );
}

/* ── Composer ────────────────────────────────────────────────────────────── */

function Composer({
  to,
  starting,
  canSend,
  onSend,
}: {
  to: string;
  /** The first message will move the conversation to its own address, with a new composer. */
  starting: boolean;
  canSend: MessageEligibility;
  onSend: (body: string) => void;
}) {
  const [text, setText] = useState("");
  const ref = useAutoHeight(text);
  // Desktop: Enter sends, Shift+Enter is a new line. Phones: Enter is a new line.
  const enterSends = useMediaQuery("(hover: hover) and (pointer: fine)");
  const left = MESSAGE_LIMITS.bodyMax - text.length;
  const ready = text.trim().length > 0 && left >= 0;

  // What you type while the conversation moves goes along (#539). Before paint, so the text and the focus never blink.
  const latest = useRef(text);
  useLayoutEffect(() => {
    latest.current = text;
  }, [text]);
  useLayoutEffect(() => {
    if (starting) return () => keepTyped(to, latest.current);
    const kept = takeTyped(to);
    if (!kept) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the old composer hands it over only as this one appears
    setText(kept);
    ref.current?.focus();
  }, [to, starting, ref]);

  const submit = () => {
    if (!ready) return;
    onSend(text.trim());
    setText("");
    ref.current?.focus();
  };

  const reason = !canSend.allowed && (
    <InlineAlert tone="info">{canSend.reason ?? "You can't send messages here."}</InlineAlert>
  );
  // What was typed before stays, to copy (#539).
  if (reason && !text) return <div className="shrink-0 border-t border-line p-3">{reason}</div>;

  return (
    <div className="shrink-0 border-t border-line">
      {reason && <div className="px-3 pt-3">{reason}</div>}
      <form
        className="flex items-end gap-2 p-3 pb-[calc(0.75rem+var(--safe-bottom))] md:pb-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="min-w-0 flex-1">
          <Textarea
            ref={ref}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (enterSends && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            placeholder="Write a message"
            aria-label="Message"
            className="field-sizing-content max-h-40 min-h-10 resize-none"
          />
          {left < 200 && (
            <p className={cn("mt-1 text-right text-xs", left < 0 ? "text-danger" : "text-fg-subtle")}>
              {left < 0 ? `${-left} characters over the limit` : `${left} characters left`}
            </p>
          )}
          <CharCountAnnouncement count={text.length} max={MESSAGE_LIMITS.bodyMax} />
        </div>
        <Button type="submit" size="icon" disabled={!ready} aria-label="Send">
          <Send />
        </Button>
      </form>
    </div>
  );
}

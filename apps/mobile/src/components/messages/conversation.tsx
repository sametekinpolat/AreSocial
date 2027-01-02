import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AppState, FlatList, Pressable, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { KeyboardController, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Copy, Flag, RotateCcw, Send, Trash2, X } from "lucide-react-native";
import type { DirectMessage, MessageEligibility, MessagePerson } from "@aresocial/shared/api";
import { createMessageAnnouncer } from "@aresocial/shared/message-announcer";
import { goneLabel, messageActions, newDay, newMessagesText, personName, senderName, timeLabel } from "@aresocial/shared/message-format";
import { compareMessages, stillUnsent } from "@aresocial/shared/message-merge";
import { deliveries, FAILED_LABEL, WAITING_LABEL, type Delivery } from "@aresocial/shared/message-sender";
import { MESSAGE_LIMITS } from "@aresocial/shared/validations/messages";
import { useFollowNewest, useKeyboardScroll } from "@/components/layout/keyboard-list";
import { openReport } from "@/components/safety/safety-menu-items";
import { FocusMenu, focusBackdrop, InlineAlert, Input, MenuItem, Text, useToast, type FocusRect } from "@/components/ui";
import {
  catchUpConversation,
  messageKeys,
  messageSender,
  useDeleteMessage,
  useKeptText,
  useMarkConversationRead,
  useOutbox,
  type UnsentMessage,
} from "@/hooks/use-messages";
import { holdUpdate } from "@/lib/app-update";
import { announce, useAnnounceCharCount, useAnnounceOnIOS } from "@/lib/announce";
import { cx } from "@/lib/cx";
import { setOpenConversation } from "@/lib/open-conversation";
import { useCatchUp, useRealtime, useStreamEvents } from "@/providers/realtime";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";
import { MessageText } from "./message-parts";

/**
 * One conversation (#341), like the web's (#340): the messages, newest at
 * the bottom (older ones load as you scroll up, and after a gap in the live
 * stream the newest page loads again, #378), and the composer, which moves
 * up with the messages when the keyboard opens (#562). Without a
 * `conversationId` it's one about to start: the first message creates it.
 */

type Row = { kind: "sent"; message: DirectMessage } | { kind: "pending"; item: UnsentMessage; delivery: Delivery };

/** The count shows within this many characters of the limit. */
const COUNT_FROM = 200;
/** This close to the newest message, the list follows new ones; further up it stays in place. */
const FOLLOW_WITHIN = 80;

const appInFront = () => AppState.currentState !== "background" && AppState.currentState !== "inactive";

export function Conversation({
  conversationId,
  tap,
  other,
  messages,
  canSend,
  older,
}: {
  conversationId: string | null;
  /** Changes with every tapped push for this conversation (#489). */
  tap?: string;
  other: MessagePerson;
  messages: DirectMessage[];
  canSend: MessageEligibility;
  older?: { has: boolean; loading: boolean; load: () => void };
}) {
  const { user } = useSession();
  const viewerId = user?.id ?? null;
  const insets = useSafeAreaInsets();
  /** The held message's id (an unsent one's key) and place; the message itself is read live, since it can be deleted meanwhile. */
  const [menuFor, setMenuFor] = useState<{ id: string; rect: FocusRect } | null>(null);
  const held = messages.find((m) => m.id === menuFor?.id);
  const outbox = useOutbox(other.id, conversationId);
  const unsent = stillUnsent(outbox.unsent, messages);
  const waiting = useSyncExternalStore(messageSender.subscribe, messageSender.waiting);
  const delivery = deliveries(unsent, waiting);
  const heldUnsent = unsent.find((item) => item.clientKey === menuFor?.id);
  const menuOpen = !!heldUnsent || (!!held && messageActions(held.state, held.senderId === viewerId).any);
  useHoldUpdateInFront(unsent.length > 0);
  // They arrived, though their answers got lost (#369): nothing left to retry.
  const arrived = outbox.unsent.filter((item) => item.error !== null && !unsent.includes(item));
  useEffect(() => arrived.forEach(outbox.remove));
  const markRead = useMarkConversationRead();

  const queryClient = useQueryClient();
  const list = useRef<FlatList<Row>>(null);
  const renderScroll = useKeyboardScroll();
  const follow = useFollowNewest(list, FOLLOW_WITHIN);
  // The push was about the newest message. One that still loads is followed from there.
  const toNewest = useRef(follow.toNewest);
  useEffect(() => {
    toNewest.current = follow.toNewest;
  });
  useEffect(() => {
    if (tap) toNewest.current();
  }, [tap]);

  /**
   * The newest message with nothing missing before it. Only up to here is it
   * read: a live message or your own reply can be newer than messages missed
   * in a gap, so those move it only when nothing was missed. Cached messages
   * that live ones were added to may have a gap: null until the first catch-up.
   */
  const synced = useRef<DirectMessage | null>(null);
  const [untouched] = useState(
    () => !!conversationId && queryClient.getQueryState(messageKeys.conversation(conversationId))?.dataUpdateCount === 1
  );
  /** The gap count when the newest page was last loaded. */
  const syncedAtGap = useRef(-1);
  /** The last live message, which may arrive while that page is still loading. */
  const lastLive = useRef<{ message: DirectMessage; gap: number } | null>(null);
  const { gapCount } = useRealtime();
  const advance = (message: DirectMessage | undefined) => {
    if (message && (!synced.current || compareMessages(message, synced.current) > 0)) synced.current = message;
  };

  const focused = useRef(false);

  // Screen readers hear new messages from the other person (#424). Behind another screen or app, they wait.
  const name = useRef(personName(other));
  useEffect(() => {
    name.current = personName(other);
  });
  const announcer = useRef<ReturnType<typeof createMessageAnnouncer> | null>(null);
  useEffect(() => {
    const created = createMessageAnnouncer({
      speak: (fresh) => announce(newMessagesText(fresh, name.current)),
      canSpeak: () => focused.current && appInFront(),
    });
    announcer.current = created;
    return created.stop;
  }, []);
  /** Of a loaded page: the messages that weren't in the list before, and those gone since. Older ones aren't new. */
  const hearPage = (page: DirectMessage[], shown: DirectMessage[]) => {
    const oldest = shown[0];
    const ids = new Set(shown.map((m) => m.id));
    announcer.current?.hear(
      page.filter(
        (m) =>
          m.senderId === other.id &&
          (m.state !== "visible" || (!ids.has(m.id) && (!oldest || compareMessages(m, oldest) > 0)))
      )
    );
  };

  const markedUpTo = useRef<string | null>(null);
  const read = () => {
    const upTo = synced.current;
    // Behind another screen, or the app isn't in front: nobody sees it.
    if (!upTo || !focused.current || !appInFront()) return;
    if (markedUpTo.current === upTo.id) return;
    markedUpTo.current = upTo.id;
    markRead.mutateAsync(upTo).catch(() => {
      // Offline: stays unread until the next catch-up.
      if (markedUpTo.current === upTo.id) markedUpTo.current = null;
    });
  };

  // On screen: its messages aren't unread, and its pushes show no banner.
  useFocusEffect(
    useCallback(() => {
      if (!conversationId) return;
      setOpenConversation(conversationId);
      focused.current = true;
      announcer.current?.flush();
      if (untouched) advance(messages.at(-1));
      read();
      return () => {
        focused.current = false;
        setOpenConversation(null);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- once per focus
    }, [conversationId])
  );
  // The stream stays open while an iPhone app is only inactive: read what came in then.
  const latestRead = useRef(read);
  useEffect(() => {
    latestRead.current = read;
  });
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      latestRead.current();
      announcer.current?.flush();
    });
    return () => subscription.remove();
  }, []);

  useCatchUp(async () => {
    if (!conversationId) return;
    const gap = gapCount();
    const { messages: page, newest, startOver } = await catchUpConversation(queryClient, conversationId, () => synced.current);
    if (startOver) follow.toNewest();
    hearPage(page, messages);
    advance(newest);
    syncedAtGap.current = gap;
    if (lastLive.current?.gap === gap && gap === gapCount()) advance(lastLive.current.message);
    read();
  });
  useStreamEvents((event) => {
    if (event.type === "message-deleted") return announcer.current?.drop(event.messageId);
    if (event.type !== "message" || event.message.conversationId !== conversationId) return;
    if (event.message.senderId === other.id) announcer.current?.hear([event.message]);
    lastLive.current = { message: event.message, gap: gapCount() };
    if (syncedAtGap.current === gapCount()) advance(event.message);
    if (event.message.senderId !== viewerId) read();
  });

  // Oldest first for the day separators; the list shows them inverted (newest at the bottom).
  const rows: Row[] = [
    ...messages.map((message) => ({ kind: "sent" as const, message })),
    ...unsent.map((item, i) => ({ kind: "pending" as const, item, delivery: delivery[i]! })),
  ];
  const dates = rows.map((r) => (r.kind === "sent" ? r.message.createdAt : r.item.createdAt));
  const inverted = [...rows].reverse();

  return (
    <View className="flex-1 bg-canvas" style={focusBackdrop(menuOpen)}>
      <FlatList
        ref={list}
        inverted
        renderScrollComponent={renderScroll}
        {...follow.listProps}
        accessibilityLabel="Messages"
        data={inverted}
        keyExtractor={(r) => (r.kind === "sent" ? r.message.id : `unsent-${r.item.id}`)}
        renderItem={({ item: row, index }) => {
          const day = newDay(dates, rows.length - 1 - index);
          return (
            <View>
              {day && (
                <Text accessibilityRole="header" className="py-2 text-center font-body-semibold text-xs text-fg-subtle">
                  {day}
                </Text>
              )}
              {row.kind === "sent" ? (
                <Bubble message={row.message} sender={senderName(row.message.senderId === viewerId, other)} mine={row.message.senderId === viewerId} held={menuOpen && row.message.id === held?.id} onMenu={(rect) => setMenuFor({ id: row.message.id, rect })} />
              ) : (
                <PendingBubble
                  item={row.item}
                  delivery={row.delivery}
                  onRetry={() => outbox.retry(row.item)}
                  onRemove={() => outbox.remove(row.item)}
                  onMenu={(rect) => setMenuFor({ id: row.item.clientKey, rect })}
                />
              )}
            </View>
          );
        }}
        contentContainerClassName="gap-1 px-3 py-3"
        onEndReached={() => older?.has && !older.loading && older.load()}
        onEndReachedThreshold={0.3}
        ListFooterComponent={older?.loading ? <Text className="py-2 text-center text-xs text-fg-subtle">Loading older messages…</Text> : undefined}
        ListEmptyComponent={
          // Inverted: flip the empty text back.
          <View className="py-10" style={{ transform: [{ scaleY: -1 }] }}>
            <Text variant="muted" className="text-center">
              {canSend.allowed ? "Say hello to start the conversation." : "No messages yet."}
            </Text>
          </View>
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      />
      <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>
        <View style={{ paddingBottom: insets.bottom }} className="border-t border-line bg-surface">
          <Composer to={other.id} starting={!conversationId} canSend={canSend} onSend={outbox.send} />
        </View>
      </KeyboardStickyView>
      {held && menuFor && (
        <MessageMenu
          open={menuOpen}
          rect={menuFor.rect}
          message={held}
          other={other}
          mine={held.senderId === viewerId}
          onClose={() => setMenuFor(null)}
        />
      )}
      {heldUnsent && menuFor && (
        <FocusMenu
          open
          onClose={() => setMenuFor(null)}
          label="Message options"
          rect={menuFor.rect}
          item={<PendingContent body={heldUnsent.body} />}
          align="right"
        >
          <CopyItem text={heldUnsent.body} onClose={() => setMenuFor(null)} />
        </FocusMenu>
      )}
    </View>
  );
}

function Bubble({
  message,
  sender,
  mine,
  held,
  onMenu,
}: {
  message: DirectMessage;
  sender: string;
  mine: boolean;
  /** Its menu is open. */
  held: boolean;
  onMenu: (rect: FocusRect) => void;
}) {
  return (
    <View className={cx("flex-row", mine ? "justify-end" : "justify-start")}>
      <Holdable
        label={`${sender}: ${message.state === "visible" ? message.body : goneLabel(message.state)}, ${timeLabel(message.createdAt)}`}
        hasMenu={messageActions(message.state, mine).any}
        held={held}
        onMenu={onMenu}
      >
        <BubbleContent message={message} mine={mine} />
      </Holdable>
    </View>
  );
}

/** A bubble that opens its menu when it's held. */
function Holdable({
  label,
  hasMenu = true,
  held,
  onMenu,
  children,
}: {
  /** What screen readers say: the sender too, which on screen only the side and colour show (#424). */
  label: string;
  hasMenu?: boolean;
  held?: boolean;
  onMenu: (rect: FocusRect) => void;
  children: ReactNode;
}) {
  const bubble = useRef<ComponentRef<typeof View>>(null);
  const measure = () => bubble.current?.measureInWindow((x, y, width, height) => onMenu({ x, y, width, height }));
  const openMenu = async () => {
    // The chat moves when the keyboard closes: measure after that.
    if (KeyboardController.isVisible()) await KeyboardController.dismiss();
    measure();
  };
  return (
    <Pressable
      ref={bubble}
      // Deleted while held: the menu follows its new size.
      onLayout={held ? measure : undefined}
      onLongPress={hasMenu ? () => void openMenu() : undefined}
      delayLongPress={400}
      accessibilityLabel={label}
      accessibilityHint={hasMenu ? "Long press for options" : undefined}
      className="max-w-[80%]"
    >
      {children}
    </Pressable>
  );
}

/** What a bubble shows, in the chat and in focus above the message's menu. */
function BubbleContent({ message, mine, focused }: { message: DirectMessage; mine: boolean; focused?: boolean }) {
  const visible = message.state === "visible";
  return (
    <View
      className={cx(
        "rounded-2xl px-3.5 py-2",
        !visible ? "border border-line" : mine ? "rounded-br-md bg-tint" : "rounded-bl-md bg-surface-2",
        // Transparent in the chat; in focus the blurred chat would show through.
        !visible && focused && "bg-canvas"
      )}
    >
      {visible ? (
        <MessageText
          text={message.body ?? ""}
          className={cx("font-body text-[15px] leading-6", mine ? "text-tint-fg" : "text-fg")}
        />
      ) : (
        <Text className="font-body text-[15px] italic text-fg-subtle">{goneLabel(message.state)}</Text>
      )}
      <Text className={cx("mt-0.5 font-body text-[11px]", mine && visible ? "text-right text-tint-fg" : "text-fg-subtle")}>
        {timeLabel(message.createdAt)}
      </Text>
    </View>
  );
}

/** Small buttons under a message, with little room before the next one. */
const UNSENT_SLOP = { top: 12, bottom: 8, left: 8, right: 8 };

const PendingContent = ({ body }: { body: string }) => (
  <View className="rounded-2xl rounded-br-md bg-tint px-3.5 py-2">
    <MessageText text={body} className="font-body text-[15px] leading-6 text-tint-fg" />
  </View>
);

/** A message on its way, waiting for the connection, or refused (#539). */
function PendingBubble({
  item,
  delivery,
  onRetry,
  onRemove,
  onMenu,
}: {
  item: UnsentMessage;
  delivery: Delivery;
  onRetry: () => void;
  onRemove: () => void;
  onMenu: (rect: FocusRect) => void;
}) {
  const { colors } = useTheme();
  const failure = item.error === null ? null : `${FAILED_LABEL} ${item.error}`;
  useAnnounceOnIOS(failure);
  const removeButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Remove unsent message"
      onPress={onRemove}
      className="flex-row items-center gap-1"
      hitSlop={UNSENT_SLOP}
    >
      <X size={12} color={colors["fg-muted"]} />
      <Text className="font-body-semibold text-xs text-fg-muted">Remove</Text>
    </Pressable>
  );
  return (
    <View className="items-end">
      <View className={cx("w-full flex-row justify-end", delivery === "sending" && "opacity-70")}>
        <Holdable label={`You: ${item.body}`} onMenu={onMenu}>
          <PendingContent body={item.body} />
        </Holdable>
      </View>
      {delivery === "failed" ? (
        <>
          <Text accessibilityLiveRegion="polite" className="mt-0.5 max-w-[80%] text-right font-body-semibold text-xs text-danger">
            {failure}
          </Text>
          <View className="mt-1 flex-row items-center gap-4">
            <Pressable accessibilityRole="button" onPress={onRetry} className="flex-row items-center gap-1" hitSlop={UNSENT_SLOP}>
              <RotateCcw size={12} color={colors.danger} />
              <Text className="font-body-semibold text-xs text-danger">Retry</Text>
            </Pressable>
            {removeButton}
          </View>
        </>
      ) : delivery === "waiting" ? (
        <View className="mt-0.5 flex-row items-center gap-4">
          <Text accessibilityLiveRegion="polite" className="font-body text-xs text-fg-subtle">
            {WAITING_LABEL}
          </Text>
          {removeButton}
        </View>
      ) : (
        <Text className="mt-0.5 font-body text-xs text-fg-subtle">Sending…</Text>
      )}
    </View>
  );
}

function CopyItem({ text, onClose }: { text: string; onClose: () => void }) {
  const toast = useToast();
  return (
    <MenuItem
      icon={Copy}
      label="Copy text"
      onPress={() => {
        onClose();
        void Clipboard.setStringAsync(text).then(() => toast("Copied", "success"));
      }}
    />
  );
}

/** Long press on a message: Copy while it has text, then Delete (yours) or Report (theirs). */
function MessageMenu({
  open,
  rect,
  message,
  other,
  mine,
  onClose,
}: {
  open: boolean;
  rect: FocusRect;
  message: DirectMessage;
  other: MessagePerson;
  mine: boolean;
  onClose: () => void;
}) {
  const remove = useDeleteMessage();
  const actions = messageActions(message.state, mine);
  return (
    <FocusMenu
      open={open}
      onClose={onClose}
      label="Message options"
      rect={rect}
      item={<BubbleContent message={message} mine={mine} focused />}
      align={mine ? "right" : "left"}
    >
      {actions.copy && (
        <CopyItem text={message.body ?? ""} onClose={onClose} />
      )}
        {actions.delete && (
          <MenuItem
            icon={Trash2}
            label="Delete"
            danger
            onPress={() => {
              onClose();
              Alert.alert("Delete this message?", "It disappears for both of you and shows as “Message deleted”.", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: () => remove.mutate(message),
                },
              ]);
            }}
          />
        )}
        {actions.report && (
          <MenuItem
            icon={Flag}
            label="Report message"
            danger
            onPress={() => {
              onClose();
              openReport("message", message.id, `this message from ${personName(other)}`, message.state !== "visible");
            }}
          />
        )}
    </FocusMenu>
  );
}

/** Unsent text here keeps the update screen away, but not from behind another screen (#432). */
function useHoldUpdateInFront(active: boolean) {
  useFocusEffect(useCallback(() => (active ? holdUpdate() : undefined), [active]));
}

/** Grows as you type; Enter adds a line, Send sends. */
function Composer({
  to,
  starting,
  canSend,
  onSend,
}: {
  to: string;
  /** The first message will move the conversation to its own screen, with a new composer. */
  starting: boolean;
  canSend: MessageEligibility;
  onSend: (body: string) => void;
}) {
  const { colors } = useTheme();
  // What you type while the conversation moves goes along (#539).
  const typed = useKeptText(to);
  const [kept] = useState(() => (starting ? "" : typed.peek()));
  const [text, setText] = useState(kept);
  const latest = useRef(text);
  useEffect(() => {
    latest.current = text;
  }, [text]);
  useEffect(() => {
    if (starting) return () => typed.keep(latest.current);
    typed.clear();
  }, [starting, typed]);
  const left = MESSAGE_LIMITS.bodyMax - text.length;
  useAnnounceCharCount(text.length, MESSAGE_LIMITS.bodyMax);
  const ready = text.trim().length > 0 && left >= 0;
  useHoldUpdateInFront(text.trim().length > 0);
  const reason = !canSend.allowed && <InlineAlert tone="neutral">{canSend.reason ?? "You can't send messages here."}</InlineAlert>;
  // What was typed before stays, to copy (#539).
  if (reason && !text) return <View className="p-3">{reason}</View>;
  return (
    <View>
      {reason && <View className="px-3 pt-3">{reason}</View>}
      <View className="flex-row items-end gap-2 p-3">
        <View className="min-w-0 flex-1">
          <Input
            value={text}
            onChangeText={setText}
            autoFocus={!!kept}
            multiline
            placeholder="Write a message"
            accessibilityLabel="Message"
            className="h-auto max-h-32 min-h-11 py-2.5"
            textAlignVertical="top"
          />
          {left < COUNT_FROM && (
            <Text className={cx("mt-1 text-right font-body text-xs", left < 0 ? "text-danger" : "text-fg-subtle")}>
              {left < 0 ? `${-left} characters over the limit` : `${left} characters left`}
            </Text>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={() => {
            onSend(text.trim());
            setText("");
          }}
          className={cx("size-11 items-center justify-center rounded-full bg-tint", !ready && "opacity-40")}
        >
          <Send size={18} color={colors["tint-fg"]} />
        </Pressable>
      </View>
    </View>
  );
}

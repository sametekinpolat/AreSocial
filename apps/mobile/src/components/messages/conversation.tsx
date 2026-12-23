import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AppState, FlatList, Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Copy, Flag, RotateCcw, Send, Trash2 } from "lucide-react-native";
import type { DirectMessage, MessageEligibility, MessagePerson } from "@aresocial/shared/api";
import { goneLabel, newDay, timeLabel } from "@aresocial/shared/message-format";
import { compareMessages } from "@aresocial/shared/message-merge";
import { MESSAGE_LIMITS } from "@aresocial/shared/validations/messages";
import { openReport } from "@/components/safety/safety-menu-items";
import { InlineAlert, Input, MenuItem, Sheet, Text, useToast } from "@/components/ui";
import { catchUpConversation, messageKeys, useDeleteMessage, useMarkConversationRead, useSendMessage } from "@/hooks/use-messages";
import { cx } from "@/lib/cx";
import { errorMessage } from "@/lib/errors";
import { setOpenConversation } from "@/lib/open-conversation";
import { useCatchUp, useRealtime, useStreamEvents } from "@/providers/realtime";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";
import { MessageText } from "./message-parts";

/**
 * One conversation (#341), like the web's (#340): the messages, newest at
 * the bottom (older ones load as you scroll up, and after a gap in the live
 * stream the newest page loads again, #378), and the composer. Without
 * a `conversationId` it's one about to start: the first message creates it.
 */

type Pending = { tempId: string; body: string; createdAt: string; failed: boolean };
type Row = { kind: "sent"; message: DirectMessage } | { kind: "pending"; item: Pending };

/** The count shows within this many characters of the limit. */
const COUNT_FROM = 200;
/** This close to the newest message, the list follows new ones; further up it stays in place. */
const FOLLOW_WITHIN = 80;

export function Conversation({
  conversationId,
  other,
  messages,
  canSend,
  older,
}: {
  conversationId: string | null;
  other: MessagePerson;
  messages: DirectMessage[];
  canSend: MessageEligibility;
  older?: { has: boolean; loading: boolean; load: () => void };
}) {
  const { user } = useSession();
  const viewerId = user?.id ?? null;
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [pending, setPending] = useState<Pending[]>([]);
  const [menuFor, setMenuFor] = useState<DirectMessage | null>(null);
  const send = useSendMessage(conversationId ? { conversationId } : { to: other.id });
  const markRead = useMarkConversationRead();

  const queryClient = useQueryClient();
  const list = useRef<FlatList<Row>>(null);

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
  const markedUpTo = useRef<string | null>(null);
  const read = () => {
    const upTo = synced.current;
    // Behind another screen, or the app isn't in front: nobody sees it.
    if (!upTo || !focused.current || AppState.currentState === "background" || AppState.currentState === "inactive") return;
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
      if (state === "active") latestRead.current();
    });
    return () => subscription.remove();
  }, []);

  useCatchUp(async () => {
    if (!conversationId) return;
    const gap = gapCount();
    const { newest, startOver } = await catchUpConversation(queryClient, conversationId, () => synced.current);
    if (startOver) list.current?.scrollToOffset({ offset: 0, animated: false });
    advance(newest);
    syncedAtGap.current = gap;
    if (lastLive.current?.gap === gap && gap === gapCount()) advance(lastLive.current.message);
    read();
  });
  useStreamEvents((event) => {
    if (event.type !== "message" || event.message.conversationId !== conversationId) return;
    lastLive.current = { message: event.message, gap: gapCount() };
    if (syncedAtGap.current === gapCount()) advance(event.message);
    if (event.message.senderId !== viewerId) read();
  });

  const deliver = (item: Pending) =>
    send.mutate(item.body, {
      onSuccess: ({ message }) => {
        setPending((list) => list.filter((p) => p.tempId !== item.tempId));
        // The first message created the conversation: move to its address.
        if (!conversationId) router.replace(`/messages/${message.conversationId}`);
      },
      onError: (e) => {
        toast(errorMessage(e), "danger");
        setPending((list) => list.map((p) => (p.tempId === item.tempId ? { ...p, failed: true } : p)));
      },
    });

  const submit = (body: string) => {
    const item = { tempId: `${Date.now()}-${Math.random()}`, body, createdAt: new Date().toISOString(), failed: false };
    setPending((list) => [...list, item]);
    deliver(item);
  };
  const retry = (item: Pending) => {
    setPending((list) => list.map((p) => (p.tempId === item.tempId ? { ...p, failed: false } : p)));
    deliver(item);
  };

  // Oldest first for the day separators; the list shows them inverted (newest at the bottom).
  const rows: Row[] = [
    ...messages.map((message) => ({ kind: "sent" as const, message })),
    ...pending.map((item) => ({ kind: "pending" as const, item })),
  ];
  const dates = rows.map((r) => (r.kind === "sent" ? r.message.createdAt : r.item.createdAt));
  const inverted = [...rows].reverse();

  return (
    <View className="flex-1 bg-canvas">
      <FlatList
        ref={list}
        inverted
        maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: FOLLOW_WITHIN }}
        accessibilityLabel="Messages"
        data={inverted}
        keyExtractor={(r) => (r.kind === "sent" ? r.message.id : r.item.tempId)}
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
                <Bubble message={row.message} mine={row.message.senderId === viewerId} onMenu={() => setMenuFor(row.message)} />
              ) : (
                <PendingBubble item={row.item} onRetry={() => retry(row.item)} />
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
          {canSend.allowed ? (
            <Composer onSend={submit} />
          ) : (
            <View className="p-3">
              <InlineAlert tone="neutral">{canSend.reason ?? "You can't send messages here."}</InlineAlert>
            </View>
          )}
        </View>
      </KeyboardStickyView>
      <MessageMenu message={menuFor} other={other} mine={menuFor?.senderId === viewerId} onClose={() => setMenuFor(null)} />
    </View>
  );
}

function Bubble({ message, mine, onMenu }: { message: DirectMessage; mine: boolean; onMenu: () => void }) {
  const visible = message.state === "visible";
  return (
    <View className={cx("flex-row", mine ? "justify-end" : "justify-start")}>
      <Pressable
        onLongPress={visible ? onMenu : undefined}
        delayLongPress={400}
        accessibilityHint={visible ? "Long press for options" : undefined}
        className={cx(
          "max-w-[80%] rounded-2xl px-3.5 py-2",
          !visible ? "border border-line" : mine ? "rounded-br-md bg-tint" : "rounded-bl-md bg-surface-2"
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
        <Text className={cx("mt-0.5 font-body text-[11px] opacity-70", mine && visible ? "text-right text-tint-fg" : "text-fg-muted")}>
          {timeLabel(message.createdAt)}
        </Text>
      </Pressable>
    </View>
  );
}

function PendingBubble({ item, onRetry }: { item: Pending; onRetry: () => void }) {
  const { colors } = useTheme();
  return (
    <View className="items-end">
      <View className="max-w-[80%] rounded-2xl rounded-br-md bg-tint px-3.5 py-2 opacity-70">
        <MessageText text={item.body} className="font-body text-[15px] leading-6 text-tint-fg" />
      </View>
      {item.failed ? (
        <Pressable accessibilityRole="button" onPress={onRetry} className="mt-0.5 flex-row items-center gap-1" hitSlop={8}>
          <RotateCcw size={12} color={colors.danger} />
          <Text className="font-body-semibold text-xs text-danger">Not sent. Retry</Text>
        </Pressable>
      ) : (
        <Text className="mt-0.5 font-body text-xs text-fg-subtle">Sending…</Text>
      )}
    </View>
  );
}

/** Long press on a message: Copy, then Delete (yours) or Report (theirs). */
function MessageMenu({
  message,
  other,
  mine,
  onClose,
}: {
  message: DirectMessage | null;
  other: MessagePerson;
  mine: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const remove = useDeleteMessage();
  return (
    <Sheet open={!!message} onClose={onClose} title="Message">
      {message && (
        <View>
          <MenuItem
            icon={Copy}
            label="Copy text"
            onPress={() => {
              onClose();
              void Clipboard.setStringAsync(message.body ?? "").then(() => toast("Copied", "success"));
            }}
          />
          {mine ? (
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
                    onPress: () => remove.mutate(message, { onError: (e) => toast(errorMessage(e), "danger") }),
                  },
                ]);
              }}
            />
          ) : (
            <MenuItem
              icon={Flag}
              label="Report message"
              danger
              onPress={() => {
                onClose();
                openReport("message", message.id, `this message from u/${other.handle}`);
              }}
            />
          )}
        </View>
      )}
    </Sheet>
  );
}

/** Grows as you type; Enter adds a line, Send sends. */
function Composer({ onSend }: { onSend: (body: string) => void }) {
  const { colors } = useTheme();
  const [text, setText] = useState("");
  const left = MESSAGE_LIMITS.bodyMax - text.length;
  const ready = text.trim().length > 0 && left >= 0;
  return (
    <View className="flex-row items-end gap-2 p-3">
      <View className="min-w-0 flex-1">
        <Input
          value={text}
          onChangeText={setText}
          multiline
          placeholder="Write a message"
          accessibilityLabel="Message"
          className="h-auto max-h-32 min-h-11 py-2.5"
          textAlignVertical="top"
        />
        {left < COUNT_FROM && (
          <Text accessibilityLiveRegion="polite" className={cx("mt-1 text-right font-body text-xs", left < 0 ? "text-danger" : "text-fg-subtle")}>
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
  );
}

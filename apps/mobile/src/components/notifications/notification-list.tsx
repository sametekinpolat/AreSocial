import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { Pressable, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { router, useFocusEffect, type Href } from "expo-router";
import { AtSign, BadgeMinus, Bell, BellRing, CalendarDays, Check, CheckCheck, CloudOff, Flag, Gavel, Mail, MessageCircle, Shield, ShieldAlert, ShieldX, Trash2, UserPlus, type LucideIcon } from "lucide-react-native";
import type { AppNotification } from "@aresocial/shared/api";
import { COMMUNITY_DELETION } from "@aresocial/shared/communities";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { groupByAge, handleLabel } from "@aresocial/shared/format";
import { NOTIFICATION_TABS } from "@aresocial/shared/notifications";
import { NOTIFICATION_FILTERS, type NotificationFilter } from "@aresocial/shared/validations/api";
import { REPORT_CATEGORIES, type ReportCategoryKey } from "@aresocial/shared/reports/categories";
import { markdownToDoc } from "@aresocial/shared/rich-text/markdown";
import { moderationNoticeText, roleNoticeText } from "@aresocial/shared/moderation";
import { known, UNKNOWN_NOTIFICATION, warnUnknown } from "@aresocial/shared/unknown";
import { ListFooter } from "@/components/layout/list-footer";
import { RichText } from "@/components/rich-text/rich-text";
import { Avatar, Button, Chip, EmptyState, InlineAlert, RelativeTime, SegmentedControl, Skeleton, Text, useToast } from "@/components/ui";
import {
  isInFilter,
  useAnswerInvite,
  useKnownUnreadCount,
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useOlderNotifications,
} from "@/hooks/use-notifications";
import { usePullRefresh } from "@/hooks/use-pull-refresh";
import { cx } from "@/lib/cx";
import { appPathForWebPath } from "@/lib/deep-links";
import { errorMessage } from "@/lib/errors";
import { openLink, siteUrl } from "@/lib/links";
import { useTheme } from "@/theme/theme-provider";

type Kind = AppNotification["type"];

const FILTER_ICONS: Record<NotificationFilter, LucideIcon> = {
  all: Bell,
  unread: BellRing,
  replies: MessageCircle,
  invites: UserPlus,
  events: CalendarDays,
};

/** How each kind looks, like the web's notifications page. */
const KINDS: Record<Kind, { icon: LucideIcon; label: string }> = {
  REPLY: { icon: MessageCircle, label: "Reply" },
  MENTION: { icon: AtSign, label: "Mention" },
  COMMUNITY_INVITE: { icon: UserPlus, label: "Invite" },
  COMMUNITY_EVENT: { icon: CalendarDays, label: "Event" },
  DIRECT_MESSAGE: { icon: Mail, label: "Message" },
  REPORTS: { icon: Flag, label: "Reports" },
  URGENT_REPORT: { icon: ShieldAlert, label: "Urgent report" },
  BADGE_REVOKED: { icon: BadgeMinus, label: "Badge" },
  MALWARE_BLOCKED: { icon: ShieldX, label: "Antivirus" },
  COMMUNITY_DELETED: { icon: Trash2, label: "Community" },
  MODERATION: { icon: Gavel, label: "Moderation" },
  COMMUNITY_ROLE: { icon: Shield, label: "Your role" },
};

/** Null for a type newer than this app (#444). */
const kindOf = (n: AppNotification) => known(KINDS, n.type, "notification type") ?? null;

/** The sentence for a notification, in the web's words. */
export function notificationText(n: AppNotification) {
  const actor = n.actorHandle ? handleLabel(n.actorHandle, n.actorUsername) : "Someone";
  const title = n.postTitle ? `“${n.postTitle}”` : null;
  const post = title ?? (n.postUnavailable ? "a post that's no longer available" : null);
  switch (n.type) {
    case "REPLY":
      return `${actor} replied ${post ? `in ${post}` : "to you"}`;
    case "MENTION":
      return `${actor} mentioned you${post ? ` in ${post}` : ""}`;
    case "COMMUNITY_INVITE":
      return `${actor} invited you to join c/${n.inviteCommunityName ?? "a community"}`;
    case "COMMUNITY_EVENT":
      return `New event in c/${n.communityName ?? "a community"}${title ? `: ${title}` : n.postUnavailable ? ": no longer available" : ""}`;
    case "DIRECT_MESSAGE":
      return `${actor} sent you a message`;
    case "REPORTS": {
      // #146: counted when the list loads.
      const where = n.siteWide ? "site-wide" : `in c/${n.communityName ?? "a community"}`;
      const count = n.reportCount ?? 0;
      if (count === 0) return `No reports waiting ${where} anymore`;
      return `${count} ${count === 1 ? "report" : "reports"} waiting ${where}`;
    }
    case "URGENT_REPORT": {
      const where = n.siteWide ? "for the AreSocial team" : `in c/${n.communityName ?? "a community"}`;
      const category = reportCategoryLabel(n.reportCategory);
      return `Urgent report ${where}${category ? `: ${category}` : ""}`;
    }
    case "BADGE_REVOKED":
      // #138: badges are managed on the website.
      return `A global moderator removed ${n.badgeName ? `your ${n.badgeName} badge` : "one of your badges"}${n.note ? `: ${n.note}` : ""}`;
    case "MALWARE_BLOCKED":
      // #102: global moderators only; the upload was already rejected.
      return `The antivirus blocked an upload from ${actor}${n.note ? `: ${n.note}` : ""}`;
    case "COMMUNITY_DELETED":
      return `c/${n.communityName ?? "a community"} ${COMMUNITY_DELETION.notice}`;
    case "MODERATION":
      return moderationNoticeText(n) ?? (n.summary || UNKNOWN_NOTIFICATION.text);
    case "COMMUNITY_ROLE":
      return roleNoticeText(n) ?? (n.summary || UNKNOWN_NOTIFICATION.text);
    default:
      n.type satisfies never;
      return n.summary || UNKNOWN_NOTIFICATION.text;
  }
}

function reportCategoryLabel(category: string | null): string | null {
  return category && category in REPORT_CATEGORIES ? REPORT_CATEGORIES[category as ReportCategoryKey].label : null;
}

/**
 * The link for a notification from a server older than `href`: an app can go
 * out before the server (docs/deployment.md). Don't add new types here; remove
 * it once every server sends `href`.
 */
function linkWithoutHref(n: AppNotification): string | null {
  const community = n.inviteCommunityName ?? n.communityName;
  if (n.type === "DIRECT_MESSAGE") return n.conversationId ? `/messages/${n.conversationId}` : "/messages";
  if (n.type === "MALWARE_BLOCKED") return n.actorUsername ? `/u/${n.actorUsername}` : null;
  if (n.siteWide) return "/moderation";
  if (n.type === "REPORTS" || n.type === "URGENT_REPORT") return community ? `/communities/${community}/moderation` : null;
  if (n.postId) return `/posts/${n.postId}${n.commentId ? `?comment=${n.commentId}` : ""}`;
  return community && n.type !== "COMMUNITY_DELETED" ? `/communities/${community}` : null;
}

/**
 * What tapping a notification opens (#425): a screen of the app, a page of the
 * website when the app has no screen for it, or null when there is nothing to
 * open. The server decides with `href`, the same link as on the web, so new
 * types need no rule here. Only paths on our own site count.
 */
function targetOf(n: AppNotification): { screen: Href } | { page: string } | null {
  const href = n.href === undefined ? linkWithoutHref(n) : n.href;
  if (!href || !/^\/(?![/\\])/.test(href)) return null;
  const [, pathname, search, hash] = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(href) ?? [];
  const screen = pathname && appPathForWebPath(pathname, search, hash);
  return screen ? { screen: screen as Href } : { page: siteUrl(href) };
}

/** A line of the list: the name of an age group, or a notification and its place in the group's card. */
type Line = { id: string; heading: string } | { id: string; n: AppNotification; first: boolean; last: boolean };

/**
 * The Notifications tab (#163, #475), like the web's page: the same filters and
 * age groups, Mark all read, and Accept or Decline on community invites. Older
 * ones load near the end. Tapping one marks it read and opens what it is about;
 * under Unread it then leaves the list.
 */
export function NotificationList({ header }: { header?: ReactElement }) {
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const { data, isPending, isError, error, refetch, dataUpdatedAt } = useNotifications(filter);
  const older = useOlderNotifications(filter, data);
  const knownUnread = useKnownUnreadCount();
  const markAll = useMarkAllRead();
  const refreshControl = usePullRefresh(refetch);

  // While another filter loads, the last count; nothing before the first load.
  const unread = data?.unread ?? knownUnread;
  const upTo = data?.newest ?? data?.items[0]?.createdAt;
  const lines = useMemo(() => {
    const shown = (data?.items ?? []).filter((n) => isInFilter(n, filter));
    return groupByAge(shown, (n) => n.createdAt, dataUpdatedAt).flatMap(({ label, items }): Line[] => [
      { id: label, heading: label },
      ...items.map((n, i) => ({ id: n.id, n, first: i === 0, last: i === items.length - 1 })),
    ]);
  }, [data, filter, dataUpdatedAt]);

  const hasOlder = older.hasNextPage && !(filter === "unread" && unread === 0);
  // Everything loaded was read, but older ones match: the end of an empty list is never reached by scrolling.
  const { isFetchingNextPage, isError: olderFailed, fetchNextPage } = older;
  const isEmptyBeforeOlder = lines.length === 0 && hasOlder;
  useEffect(() => {
    if (isEmptyBeforeOlder && !isFetchingNextPage && !olderFailed) void fetchNextPage();
  });

  return (
    <FlashList
      data={lines}
      keyExtractor={(line) => line.id}
      getItemType={(line) => ("n" in line ? line.n.type : "heading")}
      renderItem={({ item }) =>
        "n" in item ? (
          // Rows are reused for other notifications: the key starts them afresh.
          <NotificationRow key={item.id} n={item.n} first={item.first} last={item.last} />
        ) : (
          <Text variant="label" accessibilityRole="header" className="px-1 pb-2 pt-4">
            {item.heading}
          </Text>
        )
      }
      contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 24 }}
      refreshControl={refreshControl}
      ListHeaderComponent={
        <View className="gap-4">
          {header}
          <View className="flex-row flex-wrap items-center justify-between gap-3">
            <View>
              <Text variant="title" accessibilityRole="header">
                Notifications
              </Text>
              {unread !== undefined && <Text variant="small">{unread > 0 ? `${unread} unread` : "You're all caught up."}</Text>}
            </View>
            {!!unread && upTo && (
              <Button size="sm" variant="soft" icon={CheckCheck} onPress={() => markAll.mutate(upTo)}>
                Mark all read
              </Button>
            )}
          </View>
          <SegmentedControl
            label="Filter notifications"
            value={filter}
            onChange={setFilter}
            options={NOTIFICATION_FILTERS.map((value) => ({
              value,
              label: value === "unread" && unread ? `${NOTIFICATION_TABS.unread.label} · ${unread}` : NOTIFICATION_TABS[value].label,
              icon: FILTER_ICONS[value],
              alert: value === "unread" && !!unread,
            }))}
          />
        </View>
      }
      ListEmptyComponent={
        <View className="pt-4">
          {isPending || (isEmptyBeforeOlder && !olderFailed) ? (
            <View accessibilityLabel="Loading notifications" className="gap-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full rounded-card" />
              ))}
            </View>
          ) : isEmptyBeforeOlder ? null : isError ? (
            // A failed refresh keeps the list that is already here (#374).
            <EmptyState
              icon={CloudOff}
              tone="danger"
              title="Couldn't load notifications"
              description={errorMessage(error)}
              action={<Button onPress={() => void refetch()}>Try again</Button>}
            />
          ) : (
            <EmptyState icon={filter === "unread" ? CheckCheck : Bell} {...NOTIFICATION_TABS[filter].empty} />
          )}
        </View>
      }
      ListFooterComponent={
        lines.length > 0 || olderFailed ? (
          <ListFooter
            query={{ ...older, hasNextPage: hasOlder }}
            loading="Loading older notifications"
            end={older.hasLoaded ? "No older notifications." : undefined}
          />
        ) : null
      }
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        if (hasOlder && !olderFailed) void fetchNextPage();
      }}
    />
  );
}

/** What a tap on a notification does: marks it read and opens what it is about. */
function useOpenNotification() {
  const { colors } = useTheme();
  const { mutate: markRead } = useMarkRead();
  return useCallback(
    (n: AppNotification) => {
      if (!n.isRead) markRead(n.id);
      const target = targetOf(n);
      if (!target) return;
      if ("screen" in target) router.push(target.screen);
      else void openLink(target.page, colors);
    },
    [markRead, colors]
  );
}

/**
 * A tapped push asked for this notification (`/notifications?open=`, #464):
 * opens it like a tap on its row, once the list has it. Leaving the tab first
 * calls that off. `onDone` takes `open` off the address.
 */
export function OpenTappedNotification({ id, onDone }: { id: string; onDone: () => void }) {
  const open = useOpenNotification();
  const n = useNotifications("all").data?.items.find((item) => item.id === id);
  const opened = useRef(false);
  useEffect(() => {
    if (!n || opened.current) return;
    opened.current = true;
    onDone();
    open(n);
  }, [n, open, onDone]);
  useFocusEffect(useCallback(() => onDone, [onDone]));
  return null;
}

function NotificationRow({ n, first, last }: { n: AppNotification; first: boolean; last: boolean }) {
  const { colors } = useTheme();
  const open = useOpenNotification();
  const kind = kindOf(n);
  const Icon = kind?.icon ?? Bell;
  const excerpt = useMemo(() => (n.excerpt ? markdownToDoc(n.excerpt) : null), [n.excerpt]);
  const text = notificationText(n);
  const target = targetOf(n);
  const community = n.communityName ?? n.inviteCommunityName;
  // With nothing to open, a tap still marks it read.
  const canPress = !!target || !n.isRead;

  return (
    <View
      className={cx(
        "overflow-hidden border-x border-t border-line",
        first && "rounded-t-card",
        last && "rounded-b-card border-b",
        n.isRead ? "bg-surface" : "bg-tint-soft"
      )}
    >
      <Pressable
        accessibilityRole={canPress ? "button" : undefined}
        accessibilityLabel={`${n.isRead ? "" : "Unread. "}${text}`}
        accessibilityHint={canPress && !target ? "Marks it as read" : undefined}
        disabled={!canPress}
        onPress={() => open(n)}
        className="flex-row gap-3 px-3 py-3 active:bg-surface-2"
      >
        {n.actorHandle ? (
          <Avatar name={n.actorHandle} uri={n.actorImage} />
        ) : community ? (
          <Avatar name={community} shape="squircle" color={resolveCommunityColor(community)} />
        ) : (
          <Avatar name="?" />
        )}
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-body text-[15px] leading-snug text-fg">{text}</Text>
          {excerpt && <RichText doc={excerpt} preview />}
          <View className="flex-row items-center gap-1.5">
            <Icon size={13} color={colors["fg-subtle"]} />
            <Text className="font-body text-xs text-fg-subtle">{kind?.label ?? UNKNOWN_NOTIFICATION.label} ·</Text>
            <RelativeTime date={n.createdAt} suffix className="font-body text-xs text-fg-subtle" />
          </View>
        </View>
        {!n.isRead && <View accessibilityElementsHidden className="mt-2 size-2.5 rounded-full bg-tint" />}
      </Pressable>
      {n.type === "COMMUNITY_INVITE" && n.inviteId && <InviteActions n={n} />}
    </View>
  );
}

/** Accept or Decline right in the list, then the outcome, like the web. */
function InviteActions({ n }: { n: AppNotification }) {
  const answer = useAnswerInvite();
  const toast = useToast();
  const name = n.inviteCommunityName;

  if (n.inviteStatus === "ACCEPTED") {
    return (
      <View className="flex-row items-center gap-2 px-3 pb-3 pl-16">
        <Chip tone="success" icon={Check} label="Joined" />
        {name && (
          <Button size="sm" variant="ghost" onPress={() => router.push({ pathname: "/communities/[name]", params: { name } })}>
            {`Go to c/${name}`}
          </Button>
        )}
      </View>
    );
  }
  if (n.inviteStatus === "REJECTED" || n.inviteStatus === "EXPIRED") {
    return (
      <View className="flex-row px-3 pb-3 pl-16">
        <Chip label={n.inviteStatus === "EXPIRED" ? "Expired" : "Declined"} />
      </View>
    );
  }

  // A status newer than this app (#444): there may be nothing left to answer.
  if (n.inviteStatus !== "PENDING") {
    warnUnknown("invite status", n.inviteStatus);
    return null;
  }

  const respond = (accept: boolean) =>
    answer.mutate(
      { notificationId: n.id, inviteId: n.inviteId!, accept, communityName: name },
      { onSuccess: () => toast(accept ? `You joined c/${name}` : "Invite declined", accept ? "success" : "neutral") }
    );

  return (
    <View className="gap-2 px-3 pb-3 pl-16">
      <View className="flex-row gap-2">
        <Button size="sm" icon={Check} loading={answer.isPending && answer.variables?.accept} disabled={answer.isPending} onPress={() => respond(true)} accessibilityLabel={`Accept invite to c/${name}`}>
          Accept
        </Button>
        <Button size="sm" variant="ghost" disabled={answer.isPending} onPress={() => respond(false)} accessibilityLabel={`Decline invite to c/${name}`}>
          Decline
        </Button>
      </View>
      {answer.isError && <InlineAlert tone="danger">{errorMessage(answer.error)}</InlineAlert>}
    </View>
  );
}

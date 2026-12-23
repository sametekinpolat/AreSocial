import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { AtSign, BadgeMinus, Bell, BellRing, CalendarDays, Check, CheckCheck, CloudOff, Flag, Mail, MessageCircle, ShieldAlert, ShieldX, Trash2, UserPlus, type LucideIcon } from "lucide-react-native";
import type { AppNotification } from "@aresocial/shared/api";
import { COMMUNITY_DELETION } from "@aresocial/shared/communities";
import { handleLabel } from "@aresocial/shared/format";
import { REPORT_CATEGORIES, type ReportCategoryKey } from "@aresocial/shared/reports/categories";
import { markdownToDoc } from "@aresocial/shared/rich-text/markdown";
import { known, UNKNOWN_NOTIFICATION, warnUnknown } from "@aresocial/shared/unknown";
import { RichText } from "@/components/rich-text/rich-text";
import { Avatar, Button, Chip, EmptyState, InlineAlert, RelativeTime, SegmentedControl, Skeleton, Text, useToast } from "@/components/ui";
import { useAnswerInvite, useMarkAllRead, useMarkRead, useNotifications } from "@/hooks/use-notifications";
import { cx } from "@/lib/cx";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";

type Kind = AppNotification["type"];
type Filter = "all" | "unread";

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
};

/** Null for a type newer than this app (#444). */
const kindOf = (n: AppNotification) => known(KINDS, n.type, "notification type") ?? null;

/** The sentence for a notification, in the web's words. */
export function notificationText(n: AppNotification) {
  const actor = n.actorHandle ? handleLabel(n.actorHandle, n.actorUsername) : "Someone";
  const title = n.postTitle ? `“${n.postTitle}”` : null;
  switch (n.type) {
    case "REPLY":
      return `${actor} replied ${title ? `in ${title}` : "to you"}`;
    case "MENTION":
      return `${actor} mentioned you${title ? ` in ${title}` : ""}`;
    case "COMMUNITY_INVITE":
      return `${actor} invited you to join c/${n.inviteCommunityName ?? "a community"}`;
    case "COMMUNITY_EVENT":
      return `New event in c/${n.communityName ?? "a community"}${title ? `: ${title}` : ""}`;
    case "DIRECT_MESSAGE":
      return `${actor} sent you a message`;
    case "REPORTS": {
      // #146: counted when the list loads; handled in Mod tools on the website.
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
    default:
      n.type satisfies never;
      return n.summary || UNKNOWN_NOTIFICATION.text;
  }
}

function reportCategoryLabel(category: string | null): string | null {
  return category && category in REPORT_CATEGORIES ? REPORT_CATEGORIES[category as ReportCategoryKey].label : null;
}

/**
 * Where tapping a notification goes: its post, or the community. Report
 * alerts open the community; its reports are handled on the website.
 * Message notifications open the conversation. A type this app doesn't know
 * opens its post or conversation, like its push does (#444).
 */
function open(n: AppNotification) {
  if (!kindOf(n) && !n.postId && n.conversationId) {
    return router.push({ pathname: "/messages/[id]", params: { id: n.conversationId } });
  }
  // Direct messages (#341): the conversation, or the inbox.
  if (n.type === "DIRECT_MESSAGE") {
    if (n.conversationId) router.push({ pathname: "/messages/[id]", params: { id: n.conversationId } });
    else router.push("/messages");
    return;
  }
  if (n.type === "MALWARE_BLOCKED") {
    if (n.actorUsername) router.push({ pathname: "/u/[username]", params: { username: n.actorUsername } });
    return;
  }
  if (n.postId) return router.push({ pathname: "/posts/[id]", params: { id: n.postId } });
  const community = n.inviteCommunityName ?? n.communityName;
  if (community) router.push({ pathname: "/communities/[name]", params: { name: community } });
}

/**
 * The Notifications tab (#163), like the web's page: All / Unread, Mark all
 * read, and Accept or Decline on community invites. Tapping one marks it
 * read and opens its post or community.
 */
export function NotificationList() {
  const notifications = useNotifications();
  const markAll = useMarkAllRead();
  const [filter, setFilter] = useState<Filter>("all");
  const items = useMemo(
    () => (notifications.data?.items ?? []).filter((n) => filter === "all" || !n.isRead),
    [notifications.data, filter]
  );

  if (notifications.isPending) {
    return (
      <View accessibilityLabel="Loading notifications" className="gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-card" />
        ))}
      </View>
    );
  }
  if (notifications.isError) {
    return (
      <EmptyState
        icon={CloudOff}
        tone="danger"
        title="Couldn't load notifications"
        description={errorMessage(notifications.error)}
        action={<Button onPress={() => void notifications.refetch()}>Try again</Button>}
      />
    );
  }

  const unread = notifications.data.unread;
  if (notifications.data.items.length === 0) {
    return <EmptyState icon={Bell} title="Nothing here yet" description="Replies, mentions, invites and events will show up here." />;
  }

  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between gap-3">
        <View>
          <Text variant="title" accessibilityRole="header">
            Notifications
          </Text>
          <Text variant="small">{unread > 0 ? `${unread} unread` : "You're all caught up."}</Text>
        </View>
        {unread > 0 && (
          <Button size="sm" variant="soft" icon={CheckCheck} onPress={() => markAll.mutate()}>
            Mark all read
          </Button>
        )}
      </View>
      <SegmentedControl
        label="Filter notifications"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All", icon: Bell },
          { value: "unread", label: unread > 0 ? `Unread (${unread})` : "Unread", icon: BellRing },
        ]}
      />
      {items.length === 0 ? (
        <EmptyState icon={CheckCheck} title="You're all caught up" description="New activity will appear here first." />
      ) : (
        <View className="overflow-hidden rounded-card border border-line bg-surface">
          {items.map((n, i) => (
            <NotificationRow key={n.id} n={n} first={i === 0} />
          ))}
        </View>
      )}
    </View>
  );
}

function NotificationRow({ n, first }: { n: AppNotification; first: boolean }) {
  const { colors } = useTheme();
  const markRead = useMarkRead();
  const kind = kindOf(n);
  const Icon = kind?.icon ?? Bell;
  const excerpt = useMemo(() => (n.excerpt ? markdownToDoc(n.excerpt) : null), [n.excerpt]);
  const text = notificationText(n);
  // A deleted community has no page to open (#399); tapping only marks it read.
  // The same for an unknown type with no post or conversation (#444).
  const canOpen = kind
    ? n.type !== "COMMUNITY_DELETED" && !!(n.postId || n.inviteCommunityName || n.communityName)
    : !!(n.postId || n.conversationId);
  const canPress = canOpen || ((!kind || n.type === "COMMUNITY_DELETED") && !n.isRead);

  const onPress = () => {
    if (!n.isRead) markRead.mutate(n.id);
    if (canOpen) open(n);
  };

  return (
    <View className={cx(!first && "border-t border-line", !n.isRead && "bg-tint-soft")}>
      <Pressable
        accessibilityRole={canPress ? "button" : undefined}
        accessibilityLabel={`${n.isRead ? "" : "Unread. "}${text}`}
        disabled={!canPress}
        onPress={onPress}
        className="flex-row gap-3 px-3 py-3 active:bg-surface-2"
      >
        <Avatar name={n.actorHandle ?? n.inviteCommunityName ?? n.communityName ?? "?"} size="md" />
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
  if (n.inviteStatus === "REJECTED") {
    return (
      <View className="flex-row px-3 pb-3 pl-16">
        <Chip label="Declined" />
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

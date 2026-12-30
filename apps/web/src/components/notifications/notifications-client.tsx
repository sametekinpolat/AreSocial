"use client";

import { useMemo, useOptimistic, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AtSign,
  Bell,
  BellRing,
  CalendarDays,
  Check,
  CheckCheck,
  Flag,
  Gavel,
  Mail,
  MessageCircle,
  Shield,
  ShieldAlert,
  ShieldX,
  Trash2,
  UserPlus,
  type LucideIcon,
  BadgeMinus,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { CornerBadge } from "@/components/ui/corner-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Item, ItemList, ItemMeta, MetaDot } from "@/components/ui/item-list";
import { LoadMore } from "@/components/ui/load-more";
import { PageHeader } from "@/components/ui/page-header";
import { RelativeTime } from "@/components/ui/relative-time";
import { RetryAlert } from "@/components/ui/retry-alert";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { Tone } from "@/components/ui/tones";
import { toast } from "@/components/ui/toast";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { ItemListSkeleton } from "@/components/loading/skeletons";
import { LoadingRegion } from "@/components/ui/skeleton";
import { MarkdownContent } from "@/components/markdown-content";
import type { NotificationPage, SerializedNotification } from "@/actions/notifications";
import { respondToInviteAction } from "@/actions/communities";
import { useNotificationList } from "@/hooks/use-notification-list";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import { groupByAge, handleLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { COMMUNITY_DELETION } from "@aresocial/shared/communities";
import { NOTIFICATION_TABS } from "@aresocial/shared/notifications";
import { NOTIFICATION_FILTERS, type NotificationFilter } from "@aresocial/shared/validations/api";
import { moderationNoticeText, roleNoticeText } from "@aresocial/shared/moderation";
import { known, UNKNOWN_NOTIFICATION, warnUnknown } from "@aresocial/shared/unknown";
import { REPORT_CATEGORIES, type ReportCategoryKey } from "@aresocial/shared/reports/categories";

type Notification = SerializedNotification;
type Kind = Notification["type"];

/** One place for how each kind looks and reads. */
const KINDS: Record<Kind, { icon: LucideIcon; tone: Tone; label: string }> = {
  REPLY: { icon: MessageCircle, tone: "tint", label: "Reply" },
  MENTION: { icon: AtSign, tone: "tint", label: "Mention" },
  COMMUNITY_INVITE: { icon: UserPlus, tone: "success", label: "Invite" },
  COMMUNITY_EVENT: { icon: CalendarDays, tone: "event", label: "Event" },
  DIRECT_MESSAGE: { icon: Mail, tone: "neutral", label: "Message" },
  REPORTS: { icon: Flag, tone: "warning", label: "Reports" },
  URGENT_REPORT: { icon: ShieldAlert, tone: "danger", label: "Urgent report" },
  BADGE_REVOKED: { icon: BadgeMinus, tone: "neutral", label: "Badge" },
  MALWARE_BLOCKED: { icon: ShieldX, tone: "danger", label: "Antivirus" },
  COMMUNITY_DELETED: { icon: Trash2, tone: "danger", label: "Community" },
  MODERATION: { icon: Gavel, tone: "warning", label: "Moderation" },
  COMMUNITY_ROLE: { icon: Shield, tone: "tint", label: "Your role" },
};

/** Null for a type newer than this tab (#444), after a deploy. */
const kindOf = (n: Notification) => known(KINDS, n.type, "notification type") ?? null;
const UNKNOWN_KIND = { icon: Bell, tone: "neutral", label: UNKNOWN_NOTIFICATION.label } as const;

const FILTER_ICONS: Record<NotificationFilter, LucideIcon> = {
  all: Bell,
  unread: BellRing,
  replies: MessageCircle,
  invites: UserPlus,
  events: CalendarDays,
};

export function NotificationsClient({ filter, notifications }: { filter: NotificationFilter; notifications: NotificationPage }) {
  const list = useNotificationList(filter, notifications);
  const { items, unread, now, added, older, container, markRead, markAllRead, inviteAnswered } = list;
  const router = useRouter();
  const pathname = usePathname();

  // The picked filter shows at once, with a skeleton until its list arrives.
  const [isSwitching, startSwitch] = useTransition();
  const [tab, setTab] = useOptimistic(filter);
  const switchTo = (next: NotificationFilter) => {
    if (next === tab) return;
    startSwitch(() => {
      setTab(next);
      router.push(next === "all" ? pathname : `${pathname}?filter=${next}`, { scroll: false });
    });
  };
  const options = NOTIFICATION_FILTERS.map((value) => ({
    value,
    label: NOTIFICATION_TABS[value].label,
    icon: FILTER_ICONS[value],
    ...(value === "unread" && { count: unread, alert: unread > 0 }),
  }));

  // One just read leaves Unread at once.
  const rows = useMemo(() => (filter === "unread" ? items.filter((n) => !n.isRead) : items), [items, filter]);
  const groups = useMemo(() => groupByAge(rows, (n) => n.createdAt, now), [rows, now]);
  const hasOlder = list.hasOlder && !(filter === "unread" && unread === 0);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-12 pt-4 sm:px-6 md:pt-8">
      <PageHeader
        title="Notifications"
        description={unread > 0 ? `${unread} unread` : "You're all caught up."}
        actions={
          unread > 0 && (
            <Button variant="soft" size="sm" onClick={markAllRead}>
              <CheckCheck /> Mark all read
            </Button>
          )
        }
      />

      <p className="sr-only" aria-live="polite">
        {/* A new element each time, so the same words are read again. */}
        {added.count > 0 && <span key={added.load}>{`${added.count} new ${added.count === 1 ? "notification" : "notifications"}`}</span>}
      </p>
      <p className="sr-only" aria-live="polite">
        {list.isLoadingOlder
          ? "Loading older notifications"
          : older.count > 0 && (
              <span key={older.load}>
                {`${older.count} older ${older.count === 1 ? "notification" : "notifications"} loaded.${hasOlder ? "" : " There are no more."}`}
              </span>
            )}
      </p>

      <div className="sticky top-below-topbar z-20 -mx-4 mb-4 bg-canvas/90 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6">
        <SegmentedControl aria-label="Filter notifications" options={options} value={tab} onChange={switchTo} />
      </div>

      {isSwitching ? (
        <LoadingRegion label="Loading notifications">
          <ItemListSkeleton rows={5} />
        </LoadingRegion>
      ) : rows.length === 0 && !hasOlder ? (
        <EmptyState
          size={filter === "all" ? "md" : "sm"}
          icon={filter === "unread" ? <CheckCheck /> : <Bell />}
          {...NOTIFICATION_TABS[filter].empty}
          action={
            filter !== "all" ? (
              <Button variant="ghost" size="sm" onClick={() => switchTo("all")}>
                Show all
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div ref={container} className="space-y-6">
          {groups.map((group) => (
            <section key={group.label} aria-labelledby={`group-${group.label}`}>
              <h2
                id={`group-${group.label}`}
                className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-fg-subtle"
              >
                {group.label}
              </h2>
              <ItemList>
                {group.items.map((n) => (
                  <NotificationItem
                    key={n.id}
                    n={n}
                    onRead={() => markRead(n.id)}
                    onInviteResolved={(status) => inviteAnswered(n.id, status)}
                  />
                ))}
              </ItemList>
            </section>
          ))}
          {list.olderError && !list.isLoadingOlder ? (
            <RetryAlert onRetry={list.showOlder}>{list.olderError}</RetryAlert>
          ) : (
            <LoadMore show={hasOlder} pending={list.isLoadingOlder} onClick={list.showOlder} />
          )}
          {!hasOlder && older.load > 0 && <p className="text-center text-sm text-fg-muted">No older notifications.</p>}
        </div>
      )}
    </div>
  );
}

function NotificationItem({
  n,
  onRead,
  onInviteResolved,
}: {
  n: Notification;
  onRead: () => void;
  onInviteResolved: (status: "ACCEPTED" | "REJECTED") => void;
}) {
  const kind = kindOf(n) ?? UNKNOWN_KIND;
  const Icon = kind.icon;
  const community = n.communityName ?? n.inviteCommunityName;
  const showInvite = n.type === "COMMUNITY_INVITE" && n.inviteId;

  const visual = n.actorHandle ? (
    <Avatar name={n.actorHandle} src={n.actorImage} size="md" />
  ) : community ? (
    <CommunityAvatar name={community} size="md" />
  ) : (
    <Avatar name="?" size="md" />
  );

  const text = (
    <>
      <Message n={n} />
      {n.excerpt && (
        <MarkdownContent
          preview
          content={n.excerpt}
          className="mt-1.5 line-clamp-2 border-l-[3px] border-tint-line pl-2.5 text-sm text-fg-muted"
        />
      )}
      <ItemMeta>
        <span className="inline-flex items-center gap-1">
          <Icon className="size-3.5" /> {kind.label}
        </span>
        <MetaDot />
        <RelativeTime date={n.createdAt} suffix />
      </ItemMeta>
    </>
  );

  return (
    <Item
      className={cn("relative transition-colors", !n.isRead && "bg-tint-softer", n.href && "hover:bg-surface-2")}
      leading={
        <CornerBadge icon={<Icon />} tone={kind.tone} className="mt-0.5">
          {visual}
        </CornerBadge>
      }
      actions={
        !n.isRead && (
          <button
            type="button"
            onClick={onRead}
            aria-label="Mark as read"
            title="Mark as read"
            className="relative z-10 flex size-8 items-center justify-center rounded-full max-sm:absolute max-sm:right-2 max-sm:top-2 hover:bg-surface-2"
          >
            <span className="size-2.5 rounded-full bg-tint" />
          </button>
        )
      }
      footer={showInvite ? <InviteActions n={n} onResolved={onInviteResolved} /> : undefined}
    >
      {n.href ? (
        // Stretched link: the whole row opens the target.
        <Link
          href={n.href}
          // Preloading a conversation would load the whole inbox too (#486).
          prefetch={n.conversationId ? false : undefined}
          onClick={onRead}
          className="block pr-6 after:absolute after:inset-0 sm:pr-0"
        >
          {text}
        </Link>
      ) : (
        <div className="pr-6 sm:pr-0">{text}</div>
      )}
    </Item>
  );
}

function Message({ n }: { n: Notification }) {
  const actor = n.actorHandle ? <strong className="font-bold">{handleLabel(n.actorHandle, n.actorUsername)}</strong> : "Someone";
  const title = n.postTitle && <span className="font-semibold">“{n.postTitle}”</span>;
  const post = title || (n.postUnavailable && "a post that's no longer available");
  const community = (name: string | null) => <strong className="font-bold">c/{name ?? "a community"}</strong>;

  return (
    <p className="text-[15px] leading-snug text-fg">
      {n.type === "REPLY" && (
        <>
          {actor} replied {post ? <>in {post}</> : "to you"}
        </>
      )}
      {n.type === "MENTION" && (
        <>
          {actor} mentioned you{post && <> in {post}</>}
        </>
      )}
      {n.type === "COMMUNITY_INVITE" && (
        <>
          {actor} invited you to join {community(n.inviteCommunityName)}
        </>
      )}
      {n.type === "COMMUNITY_EVENT" && (
        <>
          New event in {community(n.communityName)}
          {title ? <>: {title}</> : n.postUnavailable && ": no longer available"}
        </>
      )}
      {n.type === "DIRECT_MESSAGE" && <>{actor} sent you a message</>}
      {n.type === "REPORTS" && <ReportsWaiting n={n} community={community} />}
      {n.type === "URGENT_REPORT" && (
        <>
          <strong className="font-bold text-danger">Urgent report</strong>{" "}
          {n.siteWide ? "for the AreSocial team" : <>in {community(n.communityName)}</>}
          {categoryLabel(n.reportCategory) && <>: {categoryLabel(n.reportCategory)}</>}
        </>
      )}
      {n.type === "BADGE_REVOKED" && (
        <>
          A global moderator removed{" "}
          {n.badgeName ? (
            <>
              your <strong className="font-bold">{n.badgeName}</strong> badge
            </>
          ) : (
            "one of your badges"
          )}
          {n.note && <>: {n.note}</>}
        </>
      )}
      {n.type === "MALWARE_BLOCKED" && (
        <>
          The antivirus blocked an upload from {actor}
          {n.note && <>: {n.note}</>}
        </>
      )}
      {n.type === "COMMUNITY_DELETED" && (
        <>
          {community(n.communityName)} {COMMUNITY_DELETION.notice}
        </>
      )}
      {n.type === "MODERATION" && (moderationNoticeText(n) ?? n.summary)}
      {n.type === "COMMUNITY_ROLE" && (roleNoticeText(n) ?? n.summary)}
      {!kindOf(n) && (n.summary || UNKNOWN_NOTIFICATION.text)}
    </p>
  );
}

/** "3 reports waiting in c/…" (#146), counted when the list loads. */
function ReportsWaiting({ n, community }: { n: Notification; community: (name: string | null) => React.ReactNode }) {
  const count = n.reportCount ?? 0;
  const where = n.siteWide ? <>site-wide</> : <>in {community(n.communityName)}</>;
  if (count === 0) return <>No reports waiting {where} anymore</>;
  return (
    <>
      <strong className="font-bold">
        {count} {count === 1 ? "report" : "reports"}
      </strong>{" "}
      waiting {where}
    </>
  );
}

function categoryLabel(category: string | null): string | null {
  return category && category in REPORT_CATEGORIES ? REPORT_CATEGORIES[category as ReportCategoryKey].label : null;
}

/** Accept / decline right in the list; shows the outcome afterwards. */
function InviteActions({
  n,
  onResolved,
}: {
  n: Notification;
  onResolved: (status: "ACCEPTED" | "REJECTED") => void;
}) {
  const [isPending, send] = useSend();
  const [error, setError] = useFormError("Your answer to the invite wasn't saved.");

  if (n.inviteStatus === "ACCEPTED") {
    return (
      <div className="relative z-10 flex flex-wrap items-center gap-2 sm:pl-[3.25rem]">
        <Chip tone="success">
          <Check /> Joined
        </Chip>
        <Button asChild variant="ghost" size="xs">
          <Link href={`/communities/${n.inviteCommunityName}`}>Go to c/{n.inviteCommunityName}</Link>
        </Button>
      </div>
    );
  }
  if (n.inviteStatus === "REJECTED" || n.inviteStatus === "EXPIRED") {
    return (
      <div className="relative z-10 sm:pl-[3.25rem]">
        <Chip>{n.inviteStatus === "EXPIRED" ? "Expired" : "Declined"}</Chip>
      </div>
    );
  }

  // A status newer than this tab (#444): there may be nothing left to answer.
  if (n.inviteStatus !== "PENDING") {
    warnUnknown("invite status", n.inviteStatus);
    return null;
  }

  function respond(accept: boolean) {
    setError(null);
    send(async () => {
      const result = await callAction(() => respondToInviteAction(n.inviteId!, accept));
      if (result.error) {
        setError(result.error);
        return;
      }
      onResolved(accept ? "ACCEPTED" : "REJECTED");
      if (accept) toast.success(`You joined c/${n.inviteCommunityName}`);
      else toast.info("Invite declined");
    });
  }

  return (
    <div className="relative z-10 space-y-2 sm:pl-[3.25rem]">
      <div className="flex gap-2">
        <Button size="sm" onClick={() => respond(true)} disabled={isPending} className="max-sm:flex-1">
          <Check /> {isPending ? "Joining…" : "Accept"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => respond(false)} disabled={isPending} className="max-sm:flex-1">
          Decline
        </Button>
      </div>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
    </div>
  );
}

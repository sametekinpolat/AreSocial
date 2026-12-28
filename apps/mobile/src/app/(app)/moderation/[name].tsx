import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { SignInRequired } from "@/components/auth/sign-in-required";
import {
  Ban,
  Check,
  CloudOff,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Images,
  MessageSquare,
  MicOff,
  Pin,
  PinOff,
  ScrollText,
  ShieldX,
  Tag,
  Trash2,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react-native";
import type {
  ModLogEntry,
  ModPerson,
  ModerationComment,
  ModerationPanelResponse,
  ModerationPost,
  ModerationReport,
  ModerationReportStatus,
  ModerationRestriction,
} from "@aresocial/shared/api";
import { closedLabel } from "@aresocial/shared/communities";
import { goneLabel, modLogDetails } from "@aresocial/shared/moderation";
import { describeDetail, REPORT_CATEGORIES, type ReportCategoryKey } from "@aresocial/shared/reports/categories";
import { resolveBlockedReason } from "@aresocial/shared/reports/permissions";
import { displayName, formatShortDate } from "@aresocial/shared/format";
import { REPORT_STATUSES } from "@aresocial/shared/validations/api";
import { FlairPicker } from "@/components/flairs/flair-picker";
import { RemovalSheet, ResolveSheet, RestoreSheet, RestrictSheet } from "@/components/moderation/mod-sheets";
import { Button, Card, Chip, EmptyState, InlineAlert, Screen, SegmentedControl, Sheet, Skeleton, Text } from "@/components/ui";
import {
  useDecideReport,
  useHiddenPhotos,
  useLiftRestriction,
  useModerationPanel,
  useModerationReports,
  useRemoveContent,
  useRemovedContent,
  useRestoreContent,
  useRestrict,
  useSetPinned,
  useSetPostFlair,
} from "@/hooks/use-moderation";
import { useTwoFactorStatus } from "@/hooks/use-two-factor";
import { TwoFactorRequired } from "@/components/auth/two-factor-prompt";
import { useCommunityFlairs } from "@/hooks/use-flairs";
import { errorMessage, isApiError } from "@/lib/errors";
import { mediaUrl } from "@/lib/media";
import { postRoute } from "@/lib/routes";
import { useSession } from "@/providers/session";
import { CommunityTheme, useTheme } from "@/theme/theme-provider";

type Tab = "reports" | "posts" | "comments" | "restrictions" | "log";

const person = (p: ModPerson | null, fallback = "Unknown user") => {
  const name = displayName(p, fallback);
  return p?.username ? `u/${name}` : name;
};

const openPost = (id: string, commentId?: string) => router.push(postRoute(id, commentId));

/**
 * A community's mod tools (#270), the web's moderation panel on a phone:
 * Reports, Posts, Comments, Bans & mutes and the Mod log. Tabs and actions a
 * moderator isn't allowed to use are hidden; the server refuses them anyway.
 */
export default function ModerationScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const { status } = useSession();
  const panel = useModerationPanel(name);
  // Loads the first tab along with the panel, not after it.
  useModerationReports(name, "PENDING");
  const twoFactor = useTwoFactorStatus();
  const [tab, setTab] = useState<Tab>("reports");
  if (status !== "signed-in") return <SignInRequired />;

  return (
    <CommunityTheme name={name} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `Mod tools · c/${name}` }} />
      {panel.data ? (
        <Panel data={panel.data} tab={tab} setTab={setTab} />
      ) : panel.isPending ? (
        <View accessibilityLabel="Loading mod tools" className="gap-3 p-3">
          <Skeleton className="h-10 w-full rounded-chip" />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-card" />
          ))}
        </View>
      ) : (
        <Screen>
          {isApiError(panel.error, "FORBIDDEN") && twoFactor.data?.required ? (
            // A global moderator's powers wait for an authenticator app (#350).
            <TwoFactorRequired />
          ) : isApiError(panel.error, "FORBIDDEN") ? (
            <EmptyState icon={ShieldX} title="You don't moderate this community" description="Only its moderators can open its mod tools." />
          ) : (
            <EmptyState
              icon={CloudOff}
              tone="danger"
              title="Couldn't load mod tools"
              description={errorMessage(panel.error)}
              action={<Button onPress={() => void panel.refetch()}>Try again</Button>}
            />
          )}
        </Screen>
      )}
    </CommunityTheme>
  );
}

function Panel({ data, tab, setTab }: { data: ModerationPanelResponse; tab: Tab; setTab: (t: Tab) => void }) {
  const { permissions: can } = data;
  const tabs = (
    [
      { value: "reports", label: data.pendingReports > 0 ? `Reports · ${data.pendingReports}` : "Reports", icon: Flag, show: true, alert: data.pendingReports > 0 },
      { value: "posts", label: "Posts", icon: FileText, show: can.canManagePosts },
      { value: "comments", label: "Comments", icon: MessageSquare, show: can.canManagePosts },
      { value: "restrictions", label: "Bans & mutes", icon: Ban, show: can.canRestrictUsers },
      { value: "log", label: "Mod log", icon: ScrollText, show: true },
    ] as const
  ).filter((t) => t.show);

  return (
    <Screen>
      <View className="gap-4">
        <View className="flex-row flex-wrap gap-2">
          {data.community.isClosed && <Chip tone="danger" label={closedLabel(data.community)} />}
          {can.isGlobalModerator && <Chip tone="tint" selected label="Platform mod" />}
          {can.isCommunityOwner && <Chip tone="warning" label="Owner" />}
          {can.isCommunityModerator && !can.isCommunityOwner && <Chip tone="tint" label="Moderator" />}
        </View>
        <SegmentedControl<Tab> label="Mod tools sections" options={tabs} value={tab} onChange={setTab} />
        {tab === "reports" && <ReportsTab data={data} />}
        {tab === "posts" && <PostsTab data={data} />}
        {tab === "comments" && <CommentsTab data={data} />}
        {tab === "restrictions" && <RestrictionsTab data={data} />}
        {tab === "log" && <ModLogTab entries={data.modLog} />}
      </View>
    </Screen>
  );
}

/** Filters with counts, like the web's. */
function Filters<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return (
    <SegmentedControl
      label={label}
      value={value}
      onChange={onChange}
      options={options.map((o) => ({ value: o.value, label: o.count === undefined ? o.label : `${o.label} ${o.count}` }))}
    />
  );
}

function Meta({ children }: { children: ReactNode }) {
  return <Text className="font-body text-xs text-fg-subtle">{children}</Text>;
}

// ─── Reports ─────────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<ModerationReportStatus, string> = { PENDING: "Pending", RESOLVED: "Resolved", DISMISSED: "Dismissed" };

function ReportsTab({ data }: { data: ModerationPanelResponse }) {
  const name = data.community.name;
  const [status, setStatus] = useState<ModerationReportStatus>("PENDING");
  const [resolving, setResolving] = useState<ModerationReport | null>(null);
  const decide = useDecideReport(name);
  const reports = useModerationReports(name, status);
  // Its counts show while another status loads.
  const pending = useModerationReports(name, "PENDING");
  const counts = (reports.data ?? pending.data)?.pages.at(-1)?.counts;
  const shown = reports.data?.pages.flatMap((page) => page.items);

  return (
    <View className="gap-3">
      <Filters
        label="Filter reports"
        value={status}
        onChange={setStatus}
        options={REPORT_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s], count: counts?.[s] }))}
      />
      {!shown ? (
        reports.isPending && (
          <View accessibilityLabel="Loading reports" className="gap-3">
            <Skeleton className="h-24 w-full rounded-card" />
            <Skeleton className="h-24 w-full rounded-card" />
          </View>
        )
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Flag}
          title={status === "PENDING" ? "All caught up" : `No ${STATUS_LABEL[status].toLowerCase()} reports`}
          description={status === "PENDING" ? "New reports from members will show up here." : undefined}
        />
      ) : (
        shown.map((report) => {
          // Resolving removes the post or comment, so it needs "manage posts" (#407).
          const blocked = resolveBlockedReason(report.comment ? "comment" : report.post ? "post" : null, data.permissions.canManagePosts);
          return (
            <Card key={report.id} className="gap-2 p-4">
              <ReportSummary report={report} />
              {report.status !== "PENDING" ? (
                <Chip tone={report.status === "RESOLVED" ? "success" : "neutral"} label={STATUS_LABEL[report.status]} className="self-start" />
              ) : report.aboutYou ? (
                <Chip tone="warning" label="About you · handled by others" className="self-start" />
              ) : (
                <>
                  <View className="flex-row gap-2">
                    <Button
                      size="sm"
                      icon={Check}
                      className="flex-1"
                      disabled={decide.isPending || blocked !== null}
                      onPress={() => setResolving(report)}
                    >
                      Resolve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={X}
                      className="flex-1"
                      disabled={decide.isPending}
                      onPress={() => decide.mutate({ id: report.id, decision: "dismiss" })}
                    >
                      Dismiss
                    </Button>
                  </View>
                  {blocked && <Text variant="small">{blocked}</Text>}
                </>
              )}
            </Card>
          );
        })
      )}
      {status === "PENDING" && !!counts?.aboutYou && (
        <Text variant="small" className="text-center">
          {counts.aboutYou} about you, handled by others
        </Text>
      )}
      {reports.isError && <InlineAlert tone="danger">{errorMessage(reports.error)}</InlineAlert>}
      {reports.isError && !shown ? (
        <Button variant="soft" onPress={() => void reports.refetch()}>
          Try again
        </Button>
      ) : (
        reports.hasNextPage && (
          <Button variant="soft" loading={reports.isFetchingNextPage} onPress={() => void reports.fetchNextPage()}>
            Load more
          </Button>
        )
      )}
      <ResolveSheet
        // Closes when someone else handled it first, which takes it off the list.
        open={resolving !== null && !!shown?.some((r) => r.id === resolving.id)}
        target={person(resolving?.reportedUser ?? null)}
        // Nothing left to remove when it's already gone (#456).
        removesContent={resolving?.comment && !resolving.comment.isDeleted ? "comment" : resolving?.post && !resolving.post.isDeleted ? "post" : null}
        isEvent={resolving?.post?.isEvent}
        canRestrict={data.permissions.canRestrictUsers}
        pending={decide.isPending}
        onClose={() => setResolving(null)}
        onConfirm={(action, reason) =>
          resolving && decide.mutate({ id: resolving.id, decision: "resolve", action, reason }, { onSuccess: () => setResolving(null) })
        }
      />
    </View>
  );
}

/** What a report is about and why, like the web's ReportSummary. */
function ReportSummary({ report }: { report: ModerationReport }) {
  const category = report.category && report.category in REPORT_CATEGORIES ? (report.category as ReportCategoryKey) : null;
  const detail = category ? describeDetail(category, report.categoryDetail) : null;
  const kind = report.comment ? "Comment" : report.post ? "Post" : "User";
  return (
    <View className="gap-1.5">
      <View className="flex-row flex-wrap gap-1.5">
        <Chip tone={kind === "User" ? "warning" : "neutral"} label={kind} />
        {category ? <Chip tone="danger" label={REPORT_CATEGORIES[category].label} /> : report.rule && <Chip tone="danger" label={report.rule.title} />}
        {(report.post?.isDeleted || report.comment?.isDeleted) && <Chip tone="neutral" label="Removed" />}
        {report.platformStatus && <Chip tone="tint" label="Also sent to AreSocial" />}
      </View>
      {detail && <Text className="font-body-medium text-xs text-fg-muted">{detail}</Text>}
      {report.comment ? (
        <>
          <Text className="rounded-control bg-surface-2 px-3 py-2 font-body text-sm text-fg" numberOfLines={6}>
            {report.comment.body}
          </Text>
          <Pressable accessibilityRole="link" onPress={() => openPost(report.comment!.post.id, report.comment!.id)}>
            <Text className="font-body-semibold text-xs text-tint-text">On “{report.comment.post.title}”</Text>
          </Pressable>
        </>
      ) : report.post ? (
        <Pressable accessibilityRole="link" onPress={() => openPost(report.post!.id)}>
          <Text className="font-body-semibold text-[15px] text-fg">{report.post.title}</Text>
        </Pressable>
      ) : (
        <Text className="font-body-semibold text-[15px] text-fg">{person(report.reportedUser)}</Text>
      )}
      {report.customReason && <Text className="border-l-2 border-line-strong pl-2 font-body text-sm italic text-fg-muted">{report.customReason}</Text>}
      <Meta>
        {(report.post || report.comment) && `by ${person(report.reportedUser)} · `}
        {report.reporter ? `reported by ${person(report.reporter)}` : "reporter hidden"} · {formatShortDate(report.createdAt)}
      </Meta>
    </View>
  );
}

// ─── Posts and comments ──────────────────────────────────────────────────────

const isRemovedPost = (p: ModerationPost) => p.isDeleted || p.status === "REMOVED";

function PostsTab({ data }: { data: ModerationPanelResponse }) {
  const name = data.community.name;
  const [filter, setFilter] = useState<"all" | "pinned" | "removed">("all");
  const [removing, setRemoving] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [flairing, setFlairing] = useState<string | null>(null);
  const remove = useRemoveContent(name);
  const pin = useSetPinned(name);
  // Flair (#320): the community's active flairs a moderator can give a post.
  const flairs = useCommunityFlairs(name).data?.flairs ?? [];
  const setFlair = useSetPostFlair(name);
  const posts = data.posts;
  const shown = posts.filter((p) => (filter === "pinned" ? p.isPinned && !isRemovedPost(p) : true));

  return (
    <View className="gap-3">
      <Filters
        label="Filter posts"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All", count: posts.length },
          { value: "pinned", label: "Pinned", count: posts.filter((p) => p.isPinned && !isRemovedPost(p)).length },
          { value: "removed", label: "Removed" },
        ]}
      />
      {filter === "removed" ? (
        <RemovedList name={name} kind="post" />
      ) : shown.length === 0 ? (
        <EmptyState icon={FileText} title="No posts here" />
      ) : (
        shown.map((post) => {
          const removed = isRemovedPost(post);
          return (
            <Card key={post.id} className={removed ? "gap-2 bg-surface-2 p-4" : "gap-2 p-4"}>
              <Pressable accessibilityRole="link" disabled={removed} onPress={() => openPost(post.id)}>
                <Text numberOfLines={2} className="font-body-semibold text-[15px] text-fg">
                  {post.title}
                </Text>
              </Pressable>
              <View className="flex-row flex-wrap items-center gap-2">
                <Meta>
                  {person(post.user)} · {formatShortDate(post.createdAt)}
                </Meta>
                {post.isPinned && !removed && <Chip tone="tint" icon={Pin} label="Pinned" />}
                {post.flair && <Chip tone="tint" color={post.flair.colorHex} label={post.flair.name} />}
                {removed && <Chip tone={post.goneBy === "AUTHOR" || post.goneBy === "UNKNOWN" ? "neutral" : "danger"} label={goneLabel(post.goneBy)} />}
              </View>
              {!removed ? (
                <View className="flex-row gap-2">
                  <Button
                    size="sm"
                    variant="soft"
                    icon={post.isPinned ? PinOff : Pin}
                    className="flex-1"
                    disabled={pin.isPending}
                    onPress={() => pin.mutate({ id: post.id, pinned: !post.isPinned })}
                  >
                    {post.isPinned ? "Unpin" : "Pin"}
                  </Button>
                  {(flairs.length > 0 || post.flair) && (
                    <Button
                      size="sm"
                      variant="soft"
                      icon={Tag}
                      className="flex-1"
                      accessibilityState={{ expanded: flairing === post.id }}
                      onPress={() => setFlairing(flairing === post.id ? null : post.id)}
                    >
                      Flair
                    </Button>
                  )}
                  <Button size="sm" variant="danger" icon={Trash2} className="flex-1" onPress={() => setRemoving(post.id)}>
                    Remove
                  </Button>
                </View>
              ) : null}
              {!removed && flairing === post.id && (
                <FlairPicker
                  flairs={flairs}
                  current={post.flair}
                  value={post.flair?.id ?? null}
                  onChange={(flairId) => setFlair.mutate({ id: post.id, flairId }, { onSuccess: () => setFlairing(null) })}
                  disabled={setFlair.isPending}
                  className="rounded-control border border-line p-3"
                />
              )}
              {removed && post.mediaCount > 0 ? (
                <Button size="sm" variant="soft" icon={Images} className="self-start" onPress={() => setViewing(post.id)}>
                  View photos
                </Button>
              ) : null}
            </Card>
          );
        })
      )}
      <RemovalSheet
        what="post"
        isEvent={posts.find((p) => p.id === removing)?.isEvent}
        open={removing !== null}
        pending={remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={(reason) => removing && remove.mutate({ kind: "post", id: removing, reason }, { onSuccess: () => setRemoving(null) })}
      />
      <HiddenPhotosSheet name={name} postId={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

/** What moderators removed, latest first, with "Restore" (#454), like the web's RemovedList. */
function RemovedList({ name, kind }: { name: string; kind: "post" | "comment" }) {
  const list = useRemovedContent(name, kind);
  const restore = useRestoreContent(name);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const items = list.data?.pages.flatMap((page) => page.items);

  return (
    <View className="gap-3">
      {!items ? (
        list.isPending && (
          <View accessibilityLabel={`Loading removed ${kind}s`} className="gap-3">
            <Skeleton className="h-24 w-full rounded-card" />
            <Skeleton className="h-24 w-full rounded-card" />
          </View>
        )
      ) : items.length === 0 ? (
        <EmptyState icon={kind === "post" ? FileText : MessageSquare} title={`No removed ${kind}s`} />
      ) : (
        items.map((item) => {
          const { removal } = item;
          const post = "title" in item ? item : null;
          const comment = "post" in item ? item : null;
          const text = [item.body, post?.linkUrl].filter(Boolean).join("\n\n");
          return (
            <Card key={item.id} className="gap-2 bg-surface-2 p-4">
              {post && <Text className="font-body-semibold text-[15px] text-fg">{post.title}</Text>}
              {text !== "" && <Text className="font-body text-sm text-fg">{text}</Text>}
              {comment && (
                <Pressable accessibilityRole="link" onPress={() => openPost(comment.post.id, comment.id)}>
                  <Text className="font-body-semibold text-xs text-tint-text">On “{comment.post.title}”</Text>
                </Pressable>
              )}
              <Meta>
                {person(item.user)} · {formatShortDate(item.createdAt)}
              </Meta>
              <Chip
                tone="danger"
                className="self-start"
                label={`Removed ${formatShortDate(removal.at)} by ${removal.byTeam ? "the AreSocial team" : person(removal.by, "a moderator")}`}
              />
              {removal.blocked && <Text variant="small">{removal.blocked}</Text>}
              {(!removal.blocked || !!post?.mediaCount) && (
                <View className="flex-row gap-2">
                  {!!post?.mediaCount && (
                    <Button size="sm" variant="soft" icon={Images} className="flex-1" onPress={() => setViewing(item.id)}>
                      View photos
                    </Button>
                  )}
                  {!removal.blocked && (
                    <Button size="sm" variant="soft" icon={Undo2} className="flex-1" disabled={restore.isPending} onPress={() => setRestoring(item.id)}>
                      Restore
                    </Button>
                  )}
                </View>
              )}
            </Card>
          );
        })
      )}
      {list.isError && <InlineAlert tone="danger">{errorMessage(list.error)}</InlineAlert>}
      {list.isError && !items ? (
        <Button variant="soft" onPress={() => void list.refetch()}>
          Try again
        </Button>
      ) : (
        list.hasNextPage && (
          <Button variant="soft" loading={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()}>
            Load more
          </Button>
        )
      )}
      <RestoreSheet
        what={kind}
        // Closes when someone else restored it first, which takes it off the list.
        open={restoring !== null && !!items?.some((i) => i.id === restoring)}
        pending={restore.isPending}
        onClose={() => setRestoring(null)}
        onConfirm={(reason) => restoring && restore.mutate({ kind, id: restoring, reason }, { onSuccess: () => setRestoring(null) })}
      />
      <HiddenPhotosSheet name={name} postId={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

/** A removed post's photos, loaded only while open: the signed URLs expire. */
function HiddenPhotosSheet({ name, postId, onClose }: { name: string; postId: string | null; onClose: () => void }) {
  const photos = useHiddenPhotos(name, postId ?? "", postId !== null);
  return (
    <Sheet open={postId !== null} onClose={onClose} title="Removed photos">
      <Text variant="small">{"Only moderators can see these. They aren't shown to anyone else."}</Text>
      {photos.data ? (
        <ScrollView horizontal contentContainerClassName="gap-2">
          {photos.data.items.map((p) => (
            <Image
              key={p.id}
              source={{ uri: mediaUrl(p.url) }}
              accessibilityLabel={p.alt ?? "Removed photo"}
              cachePolicy="none"
              contentFit="cover"
              style={{ width: 220, height: 220 * Math.min(1.5, p.height / Math.max(1, p.width)), borderRadius: 14 }}
            />
          ))}
          {photos.data.items.length === 0 && <Text variant="muted">No photos you can view.</Text>}
        </ScrollView>
      ) : photos.isError ? (
        <InlineAlert tone="danger">{errorMessage(photos.error)}</InlineAlert>
      ) : (
        <Skeleton className="h-52 w-full rounded-card" />
      )}
      {photos.data && photos.data.withheld > 0 && (
        <Text variant="small">{photos.data.withheld} more kept as evidence; only the AreSocial team can view them.</Text>
      )}
      <Button block variant="ghost" onPress={onClose}>
        Close
      </Button>
    </Sheet>
  );
}

function CommentsTab({ data }: { data: ModerationPanelResponse }) {
  const name = data.community.name;
  const [filter, setFilter] = useState<"all" | "removed">("all");
  const [removing, setRemoving] = useState<string | null>(null);
  const remove = useRemoveContent(name);
  const comments = data.comments;

  return (
    <View className="gap-3">
      <Filters
        label="Filter comments"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All", count: comments.length },
          { value: "removed", label: "Removed" },
        ]}
      />
      {filter === "removed" ? (
        <RemovedList name={name} kind="comment" />
      ) : comments.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No comments here" />
      ) : (
        comments.map((comment: ModerationComment) => (
          <Card key={comment.id} className={comment.isDeleted ? "gap-2 bg-surface-2 p-4" : "gap-2 p-4"}>
            <Text numberOfLines={5} className="font-body text-sm text-fg">
              {comment.body}
            </Text>
            <Pressable accessibilityRole="link" onPress={() => openPost(comment.post.id, comment.id)}>
              <Text className="font-body-semibold text-xs text-tint-text">On “{comment.post.title}”</Text>
            </Pressable>
            <View className="flex-row flex-wrap items-center gap-2">
              <Meta>
                {person(comment.user)} · {formatShortDate(comment.createdAt)}
              </Meta>
              {comment.isDeleted && <Chip tone={comment.goneBy === "AUTHOR" || comment.goneBy === "UNKNOWN" ? "neutral" : "danger"} label={goneLabel(comment.goneBy)} />}
            </View>
            {!comment.isDeleted && (
              <Button size="sm" variant="danger" icon={Trash2} className="self-start" onPress={() => setRemoving(comment.id)}>
                Remove
              </Button>
            )}
          </Card>
        ))
      )}
      <RemovalSheet
        what="comment"
        open={removing !== null}
        pending={remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={(reason) => removing && remove.mutate({ kind: "comment", id: removing, reason }, { onSuccess: () => setRemoving(null) })}
      />
    </View>
  );
}

// ─── Bans and mutes ──────────────────────────────────────────────────────────

function RestrictionsTab({ data }: { data: ModerationPanelResponse }) {
  const name = data.community.name;
  const [adding, setAdding] = useState(false);
  const restrict = useRestrict(name);
  const lift = useLiftRestriction(name);

  return (
    <View className="gap-3">
      <Button icon={MicOff} variant="soft" onPress={() => setAdding(true)}>
        Mute or ban someone
      </Button>
      {data.restrictions.length === 0 ? (
        <EmptyState icon={Ban} title="Nobody is muted or banned" />
      ) : (
        data.restrictions.map((r: ModerationRestriction) => (
          <Card key={r.id} className="gap-2 p-4">
            <View className="flex-row flex-wrap items-center gap-2">
              <Chip tone={r.type === "BAN" ? "danger" : "warning"} icon={r.type === "BAN" ? Ban : MicOff} label={r.type === "BAN" ? "Banned" : "Muted"} />
              <Text className="font-body-semibold text-[15px] text-fg">{person(r.user)}</Text>
            </View>
            {r.reason && <Text className="border-l-2 border-line-strong pl-2 font-body text-sm italic text-fg-muted">{r.reason}</Text>}
            <Meta>
              by {person(r.moderator)} · {formatShortDate(r.createdAt)}
              {r.type === "MUTE" && ` · ${r.expiresAt ? `until ${formatShortDate(r.expiresAt)}` : "until lifted"}`}
            </Meta>
            <Button size="sm" variant="outline" icon={Undo2} className="self-start" disabled={lift.isPending} onPress={() => lift.mutate(r.id)}>
              {r.type === "BAN" ? "Unban" : "Unmute"}
            </Button>
          </Card>
        ))
      )}
      <RestrictSheet
        open={adding}
        pending={restrict.isPending}
        onClose={() => setAdding(false)}
        onConfirm={(input) => restrict.mutate(input, { onSuccess: () => setAdding(false) })}
      />
    </View>
  );
}

// ─── Mod log ─────────────────────────────────────────────────────────────────

const ACTIONS: Record<string, { label: string; icon: LucideIcon }> = {
  REMOVE_POST: { label: "removed a post", icon: Trash2 },
  REMOVE_COMMENT: { label: "removed a comment", icon: Trash2 },
  RESTORE_POST: { label: "restored a post", icon: Undo2 },
  RESTORE_COMMENT: { label: "restored a comment", icon: Undo2 },
  PIN_POST: { label: "pinned a post", icon: Pin },
  UNPIN_POST: { label: "unpinned a post", icon: PinOff },
  HIDE_LINK_PREVIEW: { label: "hid a link preview", icon: EyeOff },
  SHOW_LINK_PREVIEW: { label: "showed a link preview", icon: Eye },
  CHANGE_POST_FLAIR: { label: "changed the flair of a post by", icon: Tag },
  BAN_USER: { label: "banned", icon: Ban },
  MUTE_USER: { label: "muted", icon: MicOff },
  UNBAN_USER: { label: "unbanned", icon: Undo2 },
  UNMUTE_USER: { label: "unmuted", icon: Undo2 },
  UPDATE_SETTINGS: { label: "updated settings", icon: ScrollText },
  ASSIGN_MODERATOR: { label: "made a moderator:", icon: ScrollText },
  REMOVE_MODERATOR: { label: "removed moderator", icon: ScrollText },
  UPDATE_MODERATOR_PERMISSIONS: { label: "changed permissions for", icon: ScrollText },
  CLOSE_COMMUNITY: { label: "closed the community", icon: ScrollText },
  REOPEN_COMMUNITY: { label: "reopened the community", icon: ScrollText },
  DELETE_COMMUNITY: { label: "deleted the community", icon: Trash2 },
  RESTORE_COMMUNITY: { label: "restored the community", icon: Undo2 },
  TRANSFER_COMMUNITY_OWNERSHIP: { label: "transferred ownership to", icon: ScrollText },
  RESOLVE_REPORT: { label: "resolved a report", icon: Check },
  DISMISS_REPORT: { label: "dismissed a report", icon: X },
};

function ModLogTab({ entries }: { entries: ModLogEntry[] }) {
  const { colors } = useTheme();
  if (entries.length === 0) return <EmptyState icon={ScrollText} title="Nothing logged yet" description="Every moderator action shows up here." />;
  return (
    <View className="gap-2">
      {entries.map((e) => {
        const action = ACTIONS[e.action] ?? { label: e.action.toLowerCase().replace(/_/g, " "), icon: ScrollText };
        const { reason, forPlatform } = modLogDetails(e.details);
        const target = e.targetPost?.title ?? e.targetComment?.body ?? null;
        return (
          <Card key={e.id} className="flex-row gap-3 p-3">
            <action.icon size={18} color={colors["fg-muted"]} />
            <View className="min-w-0 flex-1 gap-0.5">
              <Text className="font-body text-sm text-fg">
                <Text className="font-body-semibold text-sm text-fg">{person(e.moderator)}</Text> {action.label}
                {forPlatform && " for AreSocial"}
                {e.targetUser && <Text className="font-body-semibold text-sm text-fg"> {person(e.targetUser)}</Text>}
              </Text>
              {target && (
                <Text numberOfLines={2} className="font-body text-sm text-fg-muted">
                  {target}
                </Text>
              )}
              {reason && <Text className="font-body text-xs italic text-fg-muted">{reason}</Text>}
              <Meta>{formatShortDate(e.createdAt)}</Meta>
            </View>
          </Card>
        );
      })}
    </View>
  );
}

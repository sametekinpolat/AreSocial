import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { SignInRequired } from "@/components/auth/sign-in-required";
import {
  Ban,
  Check,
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
  Tag,
  Trash2,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react-native";
import type {
  ModLogEntry,
  ModerationPanelResponse,
  ModerationPost,
  ModerationReport,
  ModerationReportStatus,
  ModerationRestriction,
  Page,
} from "@aresocial/shared/api";
import { closedLabel } from "@aresocial/shared/communities";
import { modLogDetails } from "@aresocial/shared/moderation";
import { resolveBlockedReason } from "@aresocial/shared/reports/permissions";
import { formatShortDate } from "@aresocial/shared/format";
import { FlairPicker } from "@/components/flairs/flair-picker";
import { Filters, Meta, openPost, person } from "@/components/moderation/mod-parts";
import { ModToolsRefused } from "@/components/moderation/mod-tools-refused";
import { HiddenPhotosSheet } from "@/components/moderation/hidden-photos-sheet";
import { ReportCard, ReportQueue } from "@/components/moderation/report-queue";
import { RemovalSheet, ResolveSheet, RestoreSheet, RestrictSheet } from "@/components/moderation/mod-sheets";
import { Button, Card, Chip, EmptyState, InlineAlert, Screen, SegmentedControl, Skeleton, Text } from "@/components/ui";
import {
  useDecideReport,
  useLiftRestriction,
  useModerationComments,
  useModerationPanel,
  useModerationPosts,
  useModerationReports,
  useRemoveContent,
  useRemovedContent,
  useRestoreContent,
  useRestrict,
  useSetPinned,
  useSetPostFlair,
} from "@/hooks/use-moderation";
import { useCommunityFlairs } from "@/hooks/use-flairs";
import { errorMessage } from "@/lib/errors";
import { useSheetError } from "@/hooks/use-sheet-error";
import { useSession } from "@/providers/session";
import { CommunityTheme, useTheme } from "@/theme/theme-provider";

type Tab = "reports" | "posts" | "comments" | "restrictions" | "log";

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
          <ModToolsRefused
            error={panel.error}
            onRetry={() => void panel.refetch()}
            title="You don't moderate this community"
            description="Only its moderators can open its mod tools."
          />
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

// ─── Reports ─────────────────────────────────────────────────────────────────

function ReportsTab({ data }: { data: ModerationPanelResponse }) {
  const name = data.community.name;
  const [status, setStatus] = useState<ModerationReportStatus>("PENDING");
  const [resolving, setResolving] = useState<ModerationReport | null>(null);
  const reports = useModerationReports(name, status);
  // Its counts show while another status loads.
  const pending = useModerationReports(name, "PENDING");
  const shown = reports.data?.pages.flatMap((page) => page.items);
  // Closes when someone else handled it first, which takes it off the list.
  const resolveOpen = resolving !== null && !!shown?.some((r) => r.id === resolving.id);
  const resolveError = useSheetError(resolveOpen);
  const decide = useDecideReport(name, resolveError);

  return (
    <>
      <ReportQueue
        status={status}
        onStatusChange={setStatus}
        query={reports}
        pending={pending}
        emptyHint="New reports from members will show up here."
        renderReport={(report) => {
          // Resolving removes the post or comment, so it needs "manage posts" (#407).
          const blocked = resolveBlockedReason(report.comment ? "comment" : report.post ? "post" : null, data.permissions.canManagePosts);
          return (
            <ReportCard
              key={report.id}
              report={report}
              status={report.status}
              chips={report.platformStatus && <Chip tone="tint" label="Also sent to AreSocial" />}
            >
              <View className="flex-row gap-2">
                <Button size="sm" icon={Check} className="flex-1" disabled={decide.isPending || blocked !== null} onPress={() => setResolving(report)}>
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
            </ReportCard>
          );
        }}
      />
      <ResolveSheet
        open={resolveOpen}
        target={person(resolving?.reportedUser ?? null)}
        // Nothing left to remove when it's already gone (#456).
        removesContent={resolving?.comment && !resolving.comment.isDeleted ? "comment" : resolving?.post && !resolving.post.isDeleted ? "post" : null}
        isEvent={resolving?.post?.isEvent}
        canRestrict={data.permissions.canRestrictUsers}
        pending={decide.isPending}
        error={resolveError.message}
        onClose={() => {
          resolveError.clear();
          setResolving(null);
        }}
        onConfirm={(action, reason) =>
          resolving && decide.mutate({ id: resolving.id, decision: "resolve", action, reason }, { onSuccess: () => setResolving(null) })
        }
      />
    </>
  );
}

// ─── Posts and comments ──────────────────────────────────────────────────────

const isRemovedPost = (p: Pick<ModerationPost, "isDeleted" | "status">) => p.isDeleted || p.status === "REMOVED";

/** A list that loads a page at a time: its loading, empty and error states and "Load more" around the rows. */
function PagedList<T>({ list, label, empty, renderItem }: { list: UseInfiniteQueryResult<InfiniteData<Page<T>>>; label: string; empty: ReactNode; renderItem: (item: T) => ReactNode }) {
  const items = list.data?.pages.flatMap((page) => page.items);
  return (
    <>
      {!items ? (
        list.isPending && (
          <View accessibilityLabel={label} className="gap-3">
            <Skeleton className="h-24 w-full rounded-card" />
            <Skeleton className="h-24 w-full rounded-card" />
          </View>
        )
      ) : items.length === 0 ? (
        empty
      ) : (
        items.map(renderItem)
      )}
      {list.isError && <InlineAlert tone="danger">{errorMessage(list.error)}</InlineAlert>}
      {list.isError && !list.isFetchNextPageError ? (
        <Button variant="soft" loading={list.isRefetching} onPress={() => void list.refetch()}>
          Try again
        </Button>
      ) : (
        list.hasNextPage && (
          // Loading more would cancel a refetch that is on its way, and keep the old rows.
          <Button variant="soft" loading={list.isFetchingNextPage} disabled={list.isRefetching} onPress={() => void list.fetchNextPage()}>
            Load more
          </Button>
        )
      )}
    </>
  );
}

/** Every filter covers the whole community, a page at a time (#463), like the web's. */
function PostsTab({ data }: { data: ModerationPanelResponse }) {
  const name = data.community.name;
  const [filter, setFilter] = useState<"all" | "pinned" | "removed">("all");
  const [removing, setRemoving] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [flairing, setFlairing] = useState<string | null>(null);
  const pin = useSetPinned(name);
  // Flair (#320): the community's active flairs a moderator can give a post.
  const flairs = useCommunityFlairs(name).data?.flairs ?? [];
  const setFlair = useSetPostFlair(name);
  const all = useModerationPosts(name, "all");
  const list = useModerationPosts(name, filter === "pinned" ? "pinned" : "all");
  // The number shows while another filter loads.
  const pinned = (list.data ?? all.data)?.pages.at(-1)?.pinned;
  const toRemove = list.data?.pages.flatMap((page) => page.items).find((p) => p.id === removing && !isRemovedPost(p));
  // Someone else removed it first: the sheet closes, and stays closed if the post is restored.
  if (removing && list.data && !toRemove) setRemoving(null);
  const removeError = useSheetError(toRemove !== undefined);
  const remove = useRemoveContent(name, removeError);

  return (
    <View className="gap-3">
      <Filters
        label="Filter posts"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "pinned", label: "Pinned", count: pinned },
          { value: "removed", label: "Removed" },
        ]}
      />
      {filter === "removed" ? (
        <RemovedList name={name} kind="post" />
      ) : (
        <PagedList
          list={list}
          label="Loading posts"
          empty={<EmptyState icon={FileText} title="No posts here" />}
          renderItem={(post) => {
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
                  {removed && <Chip tone="danger" label="Removed" />}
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
          }}
        />
      )}
      <RemovalSheet
        what="post"
        isEvent={toRemove?.isEvent}
        open={toRemove !== undefined}
        pending={remove.isPending}
        error={removeError.message}
        onClose={() => {
          removeError.clear();
          setRemoving(null);
        }}
        onConfirm={(reason) => removing && remove.mutate({ kind: "post", id: removing, reason }, { onSuccess: () => setRemoving(null) })}
      />
      <HiddenPhotosSheet name={name} postId={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

/** What moderators removed, latest first, with "Restore" (#454), like the web's RemovedList. */
function RemovedList({ name, kind }: { name: string; kind: "post" | "comment" }) {
  const list = useRemovedContent(name, kind);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const items = list.data?.pages.flatMap((page) => page.items);
  // Closes when someone else restored it first, which takes it off the list.
  const restoreOpen = restoring !== null && !!items?.some((i) => i.id === restoring);
  const restoreError = useSheetError(restoreOpen);
  const restore = useRestoreContent(name, restoreError);

  return (
    <View className="gap-3">
      <PagedList
        list={list}
        label={`Loading removed ${kind}s`}
        empty={<EmptyState icon={kind === "post" ? FileText : MessageSquare} title={`No removed ${kind}s`} />}
        renderItem={(item) => {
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
        }}
      />
      <RestoreSheet
        what={kind}
        open={restoreOpen}
        pending={restore.isPending}
        error={restoreError.message}
        onClose={() => {
          restoreError.clear();
          setRestoring(null);
        }}
        onConfirm={(reason) => restoring && restore.mutate({ kind, id: restoring, reason }, { onSuccess: () => setRestoring(null) })}
      />
      <HiddenPhotosSheet name={name} postId={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

function CommentsTab({ data }: { data: ModerationPanelResponse }) {
  const name = data.community.name;
  const [filter, setFilter] = useState<"all" | "removed">("all");
  const [removing, setRemoving] = useState<string | null>(null);
  const list = useModerationComments(name);
  const isUp = list.data?.pages.some((page) => page.items.some((c) => c.id === removing && !c.isDeleted)) ?? false;
  // Like in PostsTab.
  if (removing && list.data && !isUp) setRemoving(null);
  const removeError = useSheetError(isUp);
  const remove = useRemoveContent(name, removeError);

  return (
    <View className="gap-3">
      <Filters
        label="Filter comments"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "removed", label: "Removed" },
        ]}
      />
      {filter === "removed" ? (
        <RemovedList name={name} kind="comment" />
      ) : (
        <PagedList
          list={list}
          label="Loading comments"
          empty={<EmptyState icon={MessageSquare} title="No comments here" />}
          renderItem={(comment) => (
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
                {comment.isDeleted && <Chip tone="danger" label="Removed" />}
              </View>
              {!comment.isDeleted && (
                <Button size="sm" variant="danger" icon={Trash2} className="self-start" onPress={() => setRemoving(comment.id)}>
                  Remove
                </Button>
              )}
            </Card>
          )}
        />
      )}
      <RemovalSheet
        what="comment"
        open={isUp}
        pending={remove.isPending}
        error={removeError.message}
        onClose={() => {
          removeError.clear();
          setRemoving(null);
        }}
        onConfirm={(reason) => removing && remove.mutate({ kind: "comment", id: removing, reason }, { onSuccess: () => setRemoving(null) })}
      />
    </View>
  );
}

// ─── Bans and mutes ──────────────────────────────────────────────────────────

function RestrictionsTab({ data }: { data: ModerationPanelResponse }) {
  const name = data.community.name;
  const [adding, setAdding] = useState(false);
  const restrictError = useSheetError(adding);
  const restrict = useRestrict(name, restrictError);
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
        error={restrictError.message}
        onClose={() => {
          restrictError.clear();
          setAdding(false);
        }}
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

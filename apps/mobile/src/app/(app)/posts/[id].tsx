import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Clock, CloudOff, FileX, Flame, History, MessageCircle, UserX } from "lucide-react-native";
import { buildCommentTree, type CommentData, type CommentSort } from "@aresocial/shared/comments";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { commentPath, formatCount, formatRelativeDate } from "@aresocial/shared/format";
import type { FeedPostData } from "@aresocial/shared/posts";
import { linkedCommentId } from "@aresocial/shared/validations/api";
import { hasUnknownRichText } from "@aresocial/shared/rich-text/unknown";
import { CommentBar, type CommentBarHandle, type ComposerMode } from "@/components/comments/comment-bar";
import { CommentItem, type CommentThreadContext } from "@/components/comments/comment-item";
import { CommentOptions } from "@/components/comments/comment-options";
import { useKeyboardScroll, useRevealRow } from "@/components/layout/keyboard-list";
import { ListFooter } from "@/components/layout/list-footer";
import { PostCard } from "@/components/post/post-card";
import { Avatar, Button, Chip, EmptyState, InlineAlert, SegmentedControl, Skeleton, Text, useToast } from "@/components/ui";
import { useBlockActions } from "@/hooks/use-blocks";
import { useCommentSort, useComments, useMoreComments, useMoreReplies } from "@/hooks/use-comments";
import { usePost } from "@/hooks/use-posts";
import { usePullRefresh } from "@/hooks/use-pull-refresh";
import { useScrollToComment } from "@/hooks/use-scroll-to-comment";
import { commentRows, rowKey, type CommentRow } from "@/lib/comment-rows";
import { errorMessage, isApiError } from "@/lib/errors";
import { KeyboardController, KeyboardStickyView } from "react-native-keyboard-controller";
import { siteUrl } from "@/lib/links";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

const SORTS = [
  { value: "best", label: "Best", icon: Flame },
  { value: "new", label: "New", icon: Clock },
  { value: "old", label: "Old", icon: History },
] as const satisfies readonly { value: CommentSort; label: string; icon: typeof Flame }[];

/** FlatList's own default. */
const INITIAL_ROWS = 10;

/**
 * A post's page (#173) with its comments (#178). Opens at once from a list's
 * copy of the post, then refreshes. Missing, removed and blocked posts get
 * the web's messages. The comment bar stays above the keyboard, and the
 * comments move up with it (#562). `comment` in the address puts that
 * comment's conversation first and scrolls to it (#419). A tapped push can
 * change it while the post is open (`tap`): what is being written stays (#489).
 */
export default function PostScreen() {
  const { id, comment, tap } = useLocalSearchParams<{ id: string; comment?: string; tap?: string }>();
  const linked = linkedCommentId(comment);
  const post = usePost(id);
  const title = post.data ? `c/${post.data.communityName}` : "Post";

  return (
    <>
      <Stack.Screen options={{ title }} />
      {post.data ? (
        <PostWithComments post={post.data} linked={linked} visit={`${linked}:${tap}`} onRefresh={post.refetch} />
      ) : (
        <View className="flex-1 bg-canvas p-3">
          {post.isPending ? (
            <View accessibilityLabel="Loading post" className="gap-3 rounded-card border border-line bg-surface p-4">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-7 w-4/5" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </View>
          ) : isApiError(post.error, "NOT_FOUND") ? (
            <EmptyState
              icon={FileX}
              title="This post doesn't exist or was removed"
              description="It may have been deleted by its author or removed by a moderator."
            />
          ) : isApiError(post.error, "FORBIDDEN") ? (
            <EmptyState icon={UserX} tone="neutral" title="You blocked this post's author" description={errorMessage(post.error)} />
          ) : (
            <EmptyState
              icon={CloudOff}
              tone="danger"
              title="Couldn't load this post"
              description={errorMessage(post.error)}
              action={<Button onPress={() => void post.refetch()}>Try again</Button>}
            />
          )}
        </View>
      )}
    </>
  );
}

function PostWithComments({
  post,
  linked,
  visit,
  onRefresh,
}: {
  post: FeedPostData;
  /** The comment a link asked for (#419). */
  linked: string | null;
  /** Changes when a link or a tapped push asks for a comment again. */
  visit: string;
  onRefresh: () => Promise<unknown>;
}) {
  const { user } = useSession();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { sort, pendingSort, setSort } = useCommentSort(post.id, linked);
  const comments = useComments(post.id, sort, linked);
  const refreshControl = usePullRefresh(() => Promise.all([onRefresh(), comments.refetch()]));
  const moreComments = useMoreComments(post.id, comments.data, linked);
  const moreReplies = useMoreReplies(post.id, linked);
  const list = useRef<FlatList<CommentRow>>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  // A collapsed conversation could hide the comment that was asked for.
  const [lastVisit, setLastVisit] = useState(visit);
  if (visit !== lastVisit) {
    setLastVisit(visit);
    setCollapsed(new Set());
  }
  const [mode, setMode] = useState<ComposerMode>({ kind: "new" });
  const bar = useRef<CommentBarHandle>(null);
  const scrollTo = useRef<string | null>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const renderScroll = useKeyboardScroll();

  const { items, linked: linkedPath } = comments.data ?? {};
  const tree = useMemo(() => buildCommentTree(items ?? [], sort, linkedPath), [items, sort, linkedPath]);
  const rows = useMemo(() => commentRows(tree, collapsed), [tree, collapsed]);
  // The comment whose ⋯ was tapped last. Forgotten once it can't have a menu, so that never opens by itself later.
  const [options, setOptions] = useState<{ id: string; open: boolean } | null>(null);
  const optionsRow = options && rows.find(({ more, node }) => !more && node.id === options.id && !node.isDeleted && !node.isUnavailable);
  if (options && !optionsRow) setOptions(null);
  const { confirmBlock } = useBlockActions();
  const replyTo = mode.kind === "reply" ? mode.parent.id : null;
  const reveal = useRevealRow(list, rows.findIndex((r) => !r.more && r.node.id === replyTo), replyTo);
  const linkedId = linkedPath?.at(-1) ?? null;
  const scroll = useScrollToComment(list, linkedId ? rows.findIndex((r) => !r.more && r.node.id === linkedId) : -1, visit);
  const visibleCount = post.commentCount;

  const loadingReplies = moreReplies.isPending ? moreReplies.variables.parentId : null;
  const loadReplies = useRef<(parentId: string) => void>(null);
  useEffect(() => {
    loadReplies.current = (parentId) => {
      if (!moreReplies.isPending) moreReplies.mutate({ parentId, sort });
    };
  });

  // Stays the same between renders: a new one redraws every comment (#492).
  const { id: postId, communityName, authorId: postAuthorId, title } = post;
  const viewerId = user?.id ?? null;
  const { linkedMark } = scroll;
  const ctx = useMemo<CommentThreadContext>(() => {
    // The bar is replaced: what is in it is kept first (#428).
    const switchTo = async (next: ComposerMode) => {
      await bar.current?.save();
      setMode(next);
    };
    return {
      postId,
      communityName,
      postAuthorId,
      viewerId,
      commentUrl: (id) => siteUrl(commentPath(communityName, postId, title, id)),
      linkedMark,
      onToggleCollapse: (id) =>
        setCollapsed((prev) => {
          const next = new Set(prev);
          if (!next.delete(id)) next.add(id);
          return next;
        }),
      onReply: (parent) => void switchTo({ kind: "reply", parent }),
      onEdit: (comment) => {
        // Saving from here would drop what this app doesn't know (#444).
        if (hasUnknownRichText(comment.content)) return toast("This version of the app can't edit this comment. Edit it on the website.", "warning");
        void switchTo({ kind: "edit", comment });
      },
      onOptions: (id) => setOptions({ id, open: true }),
      onMoreReplies: (id) => loadReplies.current?.(id),
    };
  }, [postId, communityName, postAuthorId, title, viewerId, linkedMark, toast]);

  // A sent comment is scrolled into view once it's in the list and the
  // keyboard has closed: until then the keyboard sets the scroll position.
  const sent = (comment: CommentData) => {
    setMode({ kind: "new" });
    void KeyboardController.dismiss().then(() => {
      scrollTo.current = comment.id;
      rerender();
    });
  };
  useEffect(() => {
    const index = scrollTo.current ? rows.findIndex((r) => r.node.id === scrollTo.current) : -1;
    if (index < 0) return;
    scrollTo.current = null;
    scroll.toSent(index);
  }, [rows, scroll]);

  const header = (
    <View className="gap-3 p-3" onLayout={scroll.onHeaderLayout}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open c/${post.communityName}`}
        onPress={() => router.push({ pathname: "/communities/[name]", params: { name: post.communityName } })}
        className="flex-row items-center gap-2.5 rounded-control px-1 py-1 active:bg-surface-2"
      >
        <Avatar name={post.communityName} shape="squircle" size="sm" color={resolveCommunityColor(post.communityName)} />
        <Text className="font-body-bold text-sm text-fg">c/{post.communityName}</Text>
      </Pressable>
      <PostCard post={post} context="detail" />
      <View className="flex-row flex-wrap items-center justify-between gap-3 pt-2">
        <View className="flex-row items-center gap-2">
          <Text variant="title" accessibilityRole="header" className="text-xl">
            Comments
          </Text>
          {comments.data && <Chip label={formatCount(visibleCount)} tone="tint" accessibilityLabel={`${visibleCount} comments`} />}
          {/* Always takes its space, so the sort control doesn't move. */}
          <View accessibilityLiveRegion="polite" className="size-5">
            {pendingSort && <ActivityIndicator size="small" color={colors["fg-subtle"]} accessibilityLabel="Loading comments" />}
          </View>
        </View>
        {tree.length > 1 && <SegmentedControl label="Sort comments" options={SORTS} value={pendingSort ?? sort} onChange={(next) => void setSort(next)} />}
      </View>
      {comments.data?.linkMissing && <InlineAlert tone="tint">This comment doesn&apos;t exist or was removed.</InlineAlert>}
    </View>
  );

  const empty = comments.isPending ? (
    <View accessibilityLabel="Loading comments" className="gap-4 px-3 pt-2">
      {[0, 1, 2].map((i) => (
        <View key={i} className="flex-row gap-2.5">
          <Skeleton className="size-8 rounded-full" />
          <View className="flex-1 gap-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </View>
        </View>
      ))}
    </View>
  ) : comments.isError ? (
    <EmptyState
      icon={CloudOff}
      tone="danger"
      title="Couldn't load comments"
      description={errorMessage(comments.error)}
      action={<Button onPress={() => void comments.refetch()}>Try again</Button>}
    />
  ) : (
    <EmptyState icon={MessageCircle} title="No comments yet" description="Start the conversation — first replies set the tone." />
  );

  return (
    <View className="flex-1 bg-canvas">
      <FlatList
        ref={list}
        testID="comments"
        data={rows}
        keyExtractor={rowKey}
        renderScrollComponent={renderScroll}
        {...reveal.listProps}
        onTouchStart={scroll.release}
        // The linked comment and those above it are drawn, and measured, at once.
        initialNumToRender={INITIAL_ROWS + (comments.data?.linked?.length ?? 0)}
        renderItem={({ item }) => (
          <View onLayout={(e) => reveal.onRowLayout(rowKey(item), e)}>
            <CommentItem
              row={item}
              ctx={ctx}
              collapsed={item.collapsible && collapsed.has(item.node.id)}
              linked={!item.more && item.node.id === linkedId}
              loading={!!item.more && item.node.id === loadingReplies}
              age={formatRelativeDate(item.node.createdAt, { suffix: false })}
            />
          </View>
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          <View className="px-3 pb-6">
            <ListFooter query={moreComments} loading="Loading more comments" />
          </View>
        }
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          // Not while another sort loads: the next page would belong to the old one (#483).
          if (!pendingSort && !moreComments.isError) void moreComments.fetchNextPage();
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onScrollToIndexFailed={scroll.onScrollToIndexFailed}
        refreshControl={refreshControl}
      />
      {/* Rides on top of the keyboard like the composer's toolbar (#156), and
          follows it as it's dragged away; at the bottom of the screen otherwise. */}
      <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>
        <View style={{ paddingBottom: insets.bottom }} className="bg-surface">
          <CommentBar
            ref={bar}
            key={mode.kind === "reply" ? `reply:${mode.parent.id}` : mode.kind === "edit" ? `edit:${mode.comment.id}` : "new"}
            postId={post.id}
            mode={mode}
            onCancel={() => setMode({ kind: "new" })}
            onSent={sent}
            onSavedBefore={(comment) => setMode({ kind: "edit", comment })}
          />
        </View>
      </KeyboardStickyView>
      {optionsRow && (
        <CommentOptions
          key={options.id}
          row={optionsRow}
          ctx={ctx}
          open={options.open}
          onClose={() => setOptions({ id: options.id, open: false })}
          onBlock={confirmBlock}
        />
      )}
    </View>
  );
}

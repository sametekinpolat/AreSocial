import { useCallback, useMemo, useRef, type ReactElement } from "react";
import { ActivityIndicator, View } from "react-native";
import { FlashList, type FlashListProps, type FlashListRef } from "@shopify/flash-list";
import { useQueryClient, type InfiniteData, type QueryKey, type UseInfiniteQueryResult } from "@tanstack/react-query";
import { CloudOff, type LucideIcon } from "lucide-react-native";
import type { Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { Button, EmptyState, InlineAlert, KeyboardScrollView, Skeleton, Text } from "@/components/ui";
import { useLongBreak } from "@/hooks/use-app-focus";
import { flattenPages, refreshFromTop } from "@/hooks/use-posts";
import { usePullRefresh } from "@/hooks/use-pull-refresh";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";
import { PostCard } from "./post-card";

/**
 * An infinite list of posts (#173): the next page loads near the end, pull to
 * refresh reloads from the top, and loading, empty and error states use the
 * kit. Shared by the home feed and community pages.
 *
 * Memory and data use (#209): the query keeps at most `MAX_LIST_PAGES`
 * pages; pages dropped above load again when you scroll back up. Pull to
 * refresh reloads only the top page, and its spinner shows only for a pull,
 * not for background refetches. After a long break the list starts again
 * from the top (#376).
 */
export function PostList({
  query,
  queryKey,
  context,
  header,
  empty,
  footer,
  onRefresh,
  hide,
  keyboardAware = false,
}: {
  query: UseInfiniteQueryResult<InfiniteData<Page<FeedPostData>>>;
  /** The query's key, so pull to refresh can trim it to the top page. */
  queryKey: QueryKey;
  context: "feed" | "community";
  header?: ReactElement;
  empty: { icon: LucideIcon; title: string; description: string };
  /** Replaces the list's own footer, e.g. a community's About section. */
  footer?: ReactElement;
  /** What else a pull reloads: the header, and the footer when it replaces the posts (#376). */
  onRefresh?: () => Promise<unknown>;
  /** Leaves matching posts out, e.g. ones unsaved from the Saved list (#108). */
  hide?: (post: FeedPostData) => boolean;
  /** For a header or footer with a text field, e.g. "Invite someone" (#365). Don't change it while the list is shown. */
  keyboardAware?: boolean;
}) {
  const queryClient = useQueryClient();
  const list = useRef<FlashListRef<FeedPostData>>(null);
  const all = useMemo(() => flattenPages(query.data), [query.data]);
  const posts = useMemo(() => (hide ? all.filter((post) => !hide(post)) : all), [all, hide]);
  // FlashList reuses a card for another post, so state kept inside a card must
  // be reset or tied to the post's id (#361): a `key`, `useRecyclingState`, or
  // a `mutationKey` for a request.
  const renderItem = useCallback(({ item }: { item: FeedPostData }) => <PostCard post={item} context={context} />, [context]);
  const refreshControl = usePullRefresh(() => Promise.all([footer ? undefined : refreshFromTop(queryClient, queryKey), onRefresh?.()]));
  useLongBreak(() => {
    if (!footer) list.current?.scrollToOffset({ offset: 0, animated: false });
    void refreshFromTop(queryClient, queryKey);
  });
  const firstLoad = query.isPending;
  const failed = query.isError && posts.length === 0;

  return (
    <FlashList
      ref={list}
      renderScrollComponent={keyboardAware ? renderKeyboardScroll : undefined}
      data={footer ? [] : posts}
      keyExtractor={keyOf}
      getItemType={itemType}
      renderItem={renderItem}
      ItemSeparatorComponent={Gap}
      contentContainerStyle={{ padding: 12, paddingBottom: 32 }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        footer ? null : firstLoad ? (
          <LoadingCards />
        ) : failed ? (
          <EmptyState
            icon={CloudOff}
            tone="danger"
            title="Couldn't load posts"
            description={errorMessage(query.error)}
            action={<Button onPress={() => void query.refetch()}>Try again</Button>}
          />
        ) : (
          <EmptyState icon={empty.icon} title={empty.title} description={empty.description} />
        )
      }
      ListFooterComponent={footer ?? <ListFooter query={query} hasPosts={posts.length > 0} />}
      onStartReachedThreshold={0.6}
      onStartReached={() => {
        if (!footer && query.hasPreviousPage && !query.isFetchingPreviousPage) void query.fetchPreviousPage();
      }}
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        if (!footer && query.hasNextPage && !query.isFetchingNextPage && !query.isError) void query.fetchNextPage();
      }}
      refreshControl={refreshControl}
    />
  );
}

/** The list reaches the bottom of the screen without leaving the safe area free. */
const renderKeyboardScroll: FlashListProps<FeedPostData>["renderScrollComponent"] = (props) => <KeyboardScrollView {...props} extraKeyboardSpace={0} />;

const Gap = () => <View className="h-3" />;

const keyOf = (post: FeedPostData) => post.id;

/**
 * Cards of one kind share recycled cells, so a photo card isn't re-measured
 * into a text card's cell and back while scrolling.
 */
export const itemType = (post: FeedPostData) => (post.event ? "event" : (post.media?.kind ?? "text"));

function ListFooter({
  query,
  hasPosts,
}: {
  query: UseInfiniteQueryResult<InfiniteData<Page<FeedPostData>>>;
  hasPosts: boolean;
}) {
  const { colors } = useTheme();
  if (!hasPosts) return null;
  if (query.isFetchingNextPage) {
    return (
      <View className="items-center py-6">
        <ActivityIndicator color={colors["fg-subtle"]} accessibilityLabel="Loading more posts" />
      </View>
    );
  }
  if (query.isError) {
    return (
      <View className="gap-3 pt-4">
        <InlineAlert tone="danger">{errorMessage(query.error)}</InlineAlert>
        <Button variant="soft" onPress={() => void query.fetchNextPage()}>
          Try again
        </Button>
      </View>
    );
  }
  if (!query.hasNextPage) {
    return (
      <Text variant="small" className="py-6 text-center">
        {"You're all caught up."}
      </Text>
    );
  }
  return null;
}

/** Card-shaped placeholders while the first page loads. */
function LoadingCards() {
  return (
    <View accessibilityLabel="Loading posts" className="gap-3">
      {[0, 1, 2].map((i) => (
        <View key={i} className="gap-3 rounded-card border border-line bg-surface p-4">
          <View className="flex-row items-center gap-2.5">
            <Skeleton className="size-10" />
            <View className="flex-1 gap-1.5">
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="h-3 w-1/4" />
            </View>
          </View>
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </View>
      ))}
    </View>
  );
}

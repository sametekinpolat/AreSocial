import type { ReactElement } from "react";
import { ActivityIndicator, RefreshControl, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import type { UseInfiniteQueryResult, InfiniteData } from "@tanstack/react-query";
import { CloudOff, type LucideIcon } from "lucide-react-native";
import type { Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { Button, EmptyState, InlineAlert, Skeleton, Text } from "@/components/ui";
import { flattenPages } from "@/hooks/use-posts";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";
import { PostCard } from "./post-card";

/**
 * An infinite list of posts (#173): the next page loads near the end, pull to
 * refresh reloads from the top, and loading, empty and error states use the
 * kit. Shared by the home feed and community pages.
 */
export function PostList({
  query,
  context,
  header,
  empty,
  footer,
  hide,
}: {
  query: UseInfiniteQueryResult<InfiniteData<Page<FeedPostData>>>;
  context: "feed" | "community";
  header?: ReactElement;
  empty: { icon: LucideIcon; title: string; description: string };
  /** Replaces the list's own footer, e.g. a community's About section. */
  footer?: ReactElement;
  /** Leaves matching posts out, e.g. ones unsaved from the Saved list (#108). */
  hide?: (post: FeedPostData) => boolean;
}) {
  const { colors } = useTheme();
  const all = flattenPages(query.data);
  const posts = hide ? all.filter((post) => !hide(post)) : all;
  const firstLoad = query.isPending;
  const failed = query.isError && posts.length === 0;

  return (
    <FlashList
      data={footer ? [] : posts}
      keyExtractor={(post) => post.id}
      renderItem={({ item }) => <PostCard post={item} context={context} />}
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
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        if (!footer && query.hasNextPage && !query.isFetchingNextPage && !query.isError) void query.fetchNextPage();
      }}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => void query.refetch()}
          tintColor={colors["fg-subtle"]}
          colors={[colors.tint]}
          progressBackgroundColor={colors.surface}
        />
      }
    />
  );
}

const Gap = () => <View className="h-3" />;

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

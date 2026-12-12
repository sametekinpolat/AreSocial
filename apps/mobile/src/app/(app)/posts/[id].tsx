import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { CloudOff, FileX, UserX } from "lucide-react-native";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { PostCard } from "@/components/post/post-card";
import { Avatar, Button, EmptyState, Skeleton, Text } from "@/components/ui";
import { usePost } from "@/hooks/use-posts";
import { errorMessage, isApiError } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";

/**
 * A post's page (#173). Opens at once from a list's copy of the post, then
 * refreshes. Missing, removed and blocked posts get the web's messages.
 */
export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const post = usePost(id);
  const title = post.data ? `c/${post.data.communityName}` : "Post";

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        contentContainerClassName="gap-3 p-3 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={post.isRefetching && !post.isPlaceholderData}
            onRefresh={() => void post.refetch()}
            tintColor={colors["fg-subtle"]}
            colors={[colors.tint]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        {post.data ? (
          <>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Open c/${post.data.communityName}`}
              onPress={() => router.push({ pathname: "/communities/[name]", params: { name: post.data.communityName } })}
              className="flex-row items-center gap-2.5 rounded-control px-1 py-1 active:bg-surface-2"
            >
              <Avatar
                name={post.data.communityName}
                shape="squircle"
                size="sm"
                color={resolveCommunityColor(post.data.communityName)}
              />
              <Text className="font-body-bold text-sm text-fg">c/{post.data.communityName}</Text>
            </Pressable>
            <PostCard post={post.data} context="detail" />
          </>
        ) : post.isPending ? (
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
      </ScrollView>
    </>
  );
}

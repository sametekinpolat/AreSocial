import { useState } from "react";
import { Pressable, View } from "react-native";
import { Stack } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { Bookmark, BookmarkCheck, CloudOff } from "lucide-react-native";
import { handleLabel } from "@aresocial/shared/format";
import type { FeedPostData } from "@aresocial/shared/posts";
import { CommentSummaryCard } from "@/components/comments/comment-summary-card";
import { PostList } from "@/components/post/post-list";
import { Button, EmptyState, InlineAlert, SegmentedControl, Skeleton, Text } from "@/components/ui";
import { refreshFromTop } from "@/hooks/use-posts";
import { savedKeys, useSavedComments, useSavedPosts, useUnsaveComment } from "@/hooks/use-saved";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

type Tab = "posts" | "comments";

/**
 * Your saved posts and comments (#108), like the web's /saved. Only you can
 * see it. A post you unsave here drops out of the list at once.
 */
/** Posts unsaved from this list stay hidden until it reloads. Stable, so the list doesn't re-filter on every render. */
const isUnsaved = (post: FeedPostData) => !post.isSaved;

export default function SavedScreen() {
  const { status } = useSession();
  const [tab, setTab] = useState<Tab>("posts");
  const posts = useSavedPosts(status === "signed-in");
  const queryClient = useQueryClient();

  if (status !== "signed-in") return <SignInRequired title="Log in to see your saved posts" />;

  return (
    <>
      <Stack.Screen options={{ title: "Saved" }} />
      <PostList
        query={posts}
        queryKey={savedKeys.posts}
        onRefresh={async () => (tab === "comments" ? refreshFromTop(queryClient, savedKeys.comments) : undefined)}
        context="feed"
        hide={isUnsaved}
        header={
          <View className="gap-3 pb-3">
            <Text variant="muted">{"Only you can see what you've saved."}</Text>
            <SegmentedControl
              label="Saved items"
              value={tab}
              onChange={setTab}
              options={[
                { value: "posts", label: "Posts" },
                { value: "comments", label: "Comments" },
              ]}
            />
          </View>
        }
        footer={tab === "comments" ? <SavedComments /> : undefined}
        empty={{ icon: Bookmark, title: "No saved posts yet", description: "Tap Save on a post to keep it here for later." }}
      />
    </>
  );
}

function SavedComments() {
  const comments = useSavedComments();
  const unsave = useUnsaveComment();
  const { colors } = useTheme();
  const items = comments.data?.pages.flatMap((page) => page.items) ?? [];

  if (comments.isPending) {
    return (
      <View accessibilityLabel="Loading saved comments" className="gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-card" />
        ))}
      </View>
    );
  }
  if (comments.isError && items.length === 0) {
    return (
      <EmptyState
        icon={CloudOff}
        tone="danger"
        title="Couldn't load saved comments"
        description={errorMessage(comments.error)}
        action={<Button onPress={() => void comments.refetch()}>Try again</Button>}
      />
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState icon={Bookmark} title="No saved comments yet" description="Save a comment from its thread to keep it here." />
    );
  }

  return (
    <View className="gap-3">
      {items.map((comment) => (
        <CommentSummaryCard
          key={comment.id}
          comment={comment}
          authorName={comment.authorHandle}
          author={handleLabel(comment.authorHandle, comment.authorUsername)}
          action={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Unsave comment"
              onPress={() => unsave.mutate(comment.id)}
              hitSlop={8}
              className="size-10 items-center justify-center rounded-full active:bg-surface-2"
            >
              <BookmarkCheck size={18} color={colors["tint-text"]} />
            </Pressable>
          }
        />
      ))}
      {comments.isError && <InlineAlert tone="danger">{errorMessage(comments.error)}</InlineAlert>}
      {comments.hasNextPage && (
        <Button variant="soft" loading={comments.isFetchingNextPage} onPress={() => void comments.fetchNextPage()}>
          Show more comments
        </Button>
      )}
    </View>
  );
}

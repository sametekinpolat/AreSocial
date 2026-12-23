import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FlatList, RefreshControl, View } from "react-native";
import { Stack } from "expo-router";
import { CloudOff, MessageCircle } from "lucide-react-native";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { InboxRow } from "@/components/messages/message-parts";
import { Button, EmptyState, Skeleton, Text } from "@/components/ui";
import { catchUpInbox, useInbox } from "@/hooks/use-messages";
import { errorMessage } from "@/lib/errors";
import { useCatchUp } from "@/providers/realtime";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/** Messages (#341): your conversations, newest first, like the web's inbox. */
export default function InboxScreen() {
  const { status, user } = useSession();
  const { colors } = useTheme();
  const inbox = useInbox();
  const queryClient = useQueryClient();
  const [pullRefreshing, setPullRefreshing] = useState(false);
  useCatchUp(() => catchUpInbox(queryClient));

  if (status !== "signed-in") return <SignInRequired title="Log in to see your messages" />;

  const rows = inbox.data?.pages.flatMap((page) => page.conversations) ?? [];
  return (
    <>
      <Stack.Screen options={{ title: "Messages" }} />
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <InboxRow conversation={item} viewerId={user?.id ?? null} />}
        onEndReached={() => inbox.hasNextPage && !inbox.isFetchingNextPage && void inbox.fetchNextPage()}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          inbox.isPending ? (
            <View accessibilityLabel="Loading conversations" className="gap-3 p-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-card" />
              ))}
            </View>
          ) : inbox.isError ? (
            <EmptyState
              icon={CloudOff}
              title="Couldn't load your messages"
              description={errorMessage(inbox.error)}
              action={<Button onPress={() => void inbox.refetch()}>Try again</Button>}
              className="m-4"
            />
          ) : (
            <EmptyState
              icon={MessageCircle}
              title="No messages yet"
              description="Start a conversation from someone's profile with the Message button."
              className="m-4"
            />
          )
        }
        ListFooterComponent={
          inbox.isFetchingNextPage ? <Text className="py-3 text-center text-xs text-fg-subtle">Loading…</Text> : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={pullRefreshing}
            onRefresh={() => {
              setPullRefreshing(true);
              void inbox.refetch().finally(() => setPullRefreshing(false));
            }}
            tintColor={colors["fg-subtle"]}
            colors={[colors.tint]}
            progressBackgroundColor={colors.surface}
          />
        }
      />
    </>
  );
}

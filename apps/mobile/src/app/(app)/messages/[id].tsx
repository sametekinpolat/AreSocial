import { View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { CloudOff } from "lucide-react-native";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { Conversation } from "@/components/messages/conversation";
import { ConversationHeader } from "@/components/messages/conversation-header";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { messagesOf, useConversation } from "@/hooks/use-messages";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/** One conversation (#341). Only its two people can open it. */
export default function ConversationScreen() {
  const { id, tap } = useLocalSearchParams<{ id: string; tap?: string }>();
  const { status } = useSession();
  const conversation = useConversation(id);

  if (status !== "signed-in") return <SignInRequired title="Log in to see your messages" />;

  const first = conversation.data?.pages[0];
  if (!first) {
    return (
      <>
        <Stack.Screen options={{ title: "Conversation" }} />
        {conversation.isError ? (
          <EmptyState
            icon={CloudOff}
            title="Couldn't open this conversation"
            description={errorMessage(conversation.error)}
            action={<Button onPress={() => void conversation.refetch()}>Try again</Button>}
            className="m-4"
          />
        ) : (
          <View accessibilityLabel="Loading messages" className="gap-3 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className={i % 2 ? "ml-auto h-12 w-2/3 rounded-2xl" : "h-12 w-2/3 rounded-2xl"} />
            ))}
          </View>
        )}
      </>
    );
  }

  return (
    <>
      <ConversationHeader other={first.other} />
      <Conversation
        conversationId={first.id}
        tap={tap}
        other={first.other}
        messages={messagesOf(conversation.data)}
        canSend={first.canSend}
        older={{
          has: !!conversation.hasNextPage,
          loading: conversation.isFetchingNextPage,
          load: () => void conversation.fetchNextPage(),
        }}
      />
    </>
  );
}

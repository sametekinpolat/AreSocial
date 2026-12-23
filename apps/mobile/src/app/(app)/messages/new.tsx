import { useCallback } from "react";
import { View } from "react-native";
import { Redirect, router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { CloudOff } from "lucide-react-native";
import type { MessagePerson } from "@aresocial/shared/api";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { Conversation } from "@/components/messages/conversation";
import { ConversationHeader } from "@/components/messages/conversation-header";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { useCanMessage } from "@/hooks/use-messages";
import { useProfile } from "@/hooks/use-profile";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/**
 * `/messages/new?username=…` (#341): a conversation about to start, from a
 * profile's Message button. The first message creates it; one that already
 * exists opens instead.
 */
export default function NewConversationScreen() {
  const { username } = useLocalSearchParams<{ username?: string }>();
  const { status } = useSession();
  const profile = useProfile(username ?? "");
  const userId = profile.data?.user.id;
  const eligibility = useCanMessage(userId, status === "signed-in");
  const existing = eligibility.data?.conversationId;

  // Only while this screen is in front: `replace` acts on the one that is.
  useFocusEffect(
    useCallback(() => {
      if (existing) router.replace(`/messages/${existing}`);
    }, [existing])
  );

  if (!username) return <Redirect href="/messages" />;
  if (status !== "signed-in") return <SignInRequired title="Log in to send messages" />;

  // Only for what isn't loaded: a failed refresh keeps the chat and what you typed (#374).
  const error = (!profile.data && profile.error) || (!eligibility.data && eligibility.error);
  const retry = () => {
    if (profile.isError) void profile.refetch();
    if (eligibility.isError) void eligibility.refetch();
  };
  if (error) {
    return (
      <>
        <Stack.Screen options={{ title: "New message" }} />
        <EmptyState
          icon={CloudOff}
          title="Couldn't start this conversation"
          description={errorMessage(error)}
          action={<Button onPress={retry}>Try again</Button>}
          className="m-4"
        />
      </>
    );
  }
  if (!profile.data || !eligibility.data || existing) {
    return (
      <>
        <Stack.Screen options={{ title: "New message" }} />
        <View accessibilityLabel="Loading" className="p-4">
          <Skeleton className="h-12 w-2/3 rounded-2xl" />
        </View>
      </>
    );
  }

  const { user } = profile.data;
  const other: MessagePerson = {
    id: user.id,
    username: user.username,
    handle: user.username,
    name: user.name,
    image: user.image,
    badge: profile.data.badges[0] ?? null,
    deleted: false,
  };
  return (
    <>
      <ConversationHeader other={other} />
      <Conversation conversationId={null} other={other} messages={[]} canSend={eligibility.data} />
    </>
  );
}

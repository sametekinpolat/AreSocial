import { View } from "react-native";
import { Stack } from "expo-router";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { Ban, CloudOff, UserCheck } from "lucide-react-native";
import type { BlockedUserItem } from "@aresocial/shared/api";
import { formatMonthYear } from "@aresocial/shared/format";
import { Avatar, Button, Card, EmptyState, Screen, Skeleton, Text } from "@/components/ui";
import { UserName } from "@/components/user/user-name";
import { useBlockActions, useBlockedUsers } from "@/hooks/use-blocks";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/**
 * Blocked people (#89, #163), like the web's Settings → Privacy list: who
 * you blocked, newest first, each with Unblock.
 */
export default function BlockedScreen() {
  const { status } = useSession();
  const blocked = useBlockedUsers();
  if (status !== "signed-in") return <SignInRequired />;

  return (
    <Screen>
      <Stack.Screen options={{ title: "Blocked people" }} />
      <View className="gap-3">
        <Text variant="muted">
          {"You don't see each other's posts, comments or profiles, and they can't reply to you. They aren't told."}
        </Text>
        {blocked.data ? (
          blocked.data.length === 0 ? (
            <EmptyState icon={UserCheck} title="You haven't blocked anyone" description="Block someone from the … menu on their post, comment or profile." />
          ) : (
            blocked.data.map((user) => <BlockedRow key={user.id} user={user} />)
          )
        ) : blocked.isPending ? (
          <View accessibilityLabel="Loading blocked people" className="gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-card" />
            ))}
          </View>
        ) : (
          <EmptyState
            icon={CloudOff}
            tone="danger"
            title="Couldn't load blocked people"
            description={errorMessage(blocked.error)}
            action={<Button onPress={() => void blocked.refetch()}>Try again</Button>}
          />
        )}
      </View>
    </Screen>
  );
}

function BlockedRow({ user }: { user: BlockedUserItem }) {
  const { unblock, isPending } = useBlockActions();
  const handle = user.username ? `u/${user.username}` : user.handle;
  return (
    <Card className="flex-row items-center gap-3 p-3">
      <Avatar name={user.handle} uri={user.image} size="md" />
      <View className="min-w-0 flex-1">
        <UserName username={user.username} label={user.handle} className="font-body-semibold text-[15px] text-fg" />
        <Text variant="small">Blocked {formatMonthYear(user.blockedAt)}</Text>
      </View>
      <Button size="sm" variant="outline" icon={Ban} loading={isPending} onPress={() => unblock(user.id, handle)} accessibilityLabel={`Unblock ${handle}`}>
        Unblock
      </Button>
    </Card>
  );
}

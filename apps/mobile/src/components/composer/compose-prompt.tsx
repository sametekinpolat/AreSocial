import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { PenLine } from "lucide-react-native";
import { Avatar, Text } from "@/components/ui";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/**
 * Opens the composer (#180), like the web's collapsed composer card:
 * your avatar, "What's on your mind?" and a pen. `community` preselects
 * where the post goes. Shown only to signed-in members.
 */
export function ComposePrompt({ community }: { community?: string }) {
  const { status, user } = useSession();
  const { colors } = useTheme();
  if (status !== "signed-in") return null;
  const open = () => router.push(community ? { pathname: "/compose", params: { community } } : "/compose");
  const handle = user?.username ? `u/${user.username}` : "You";
  return (
    <View className="flex-row items-center gap-3 rounded-card border border-line bg-surface p-3">
      <Avatar name={handle} uri={user?.image} size="md" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={community ? `Write a post in c/${community}` : "Write a post"}
        onPress={open}
        className="h-11 flex-1 justify-center rounded-chip bg-surface-2 px-4 active:bg-surface-3"
      >
        <Text className="font-body text-[15px] text-fg-subtle">What&apos;s on your mind?</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New post"
        onPress={open}
        hitSlop={4}
        className="size-11 items-center justify-center rounded-control bg-tint-soft active:opacity-80"
      >
        <PenLine size={18} color={colors["tint-text"]} />
      </Pressable>
    </View>
  );
}

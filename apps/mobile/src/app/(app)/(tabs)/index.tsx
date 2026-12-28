import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Sparkles, X } from "lucide-react-native";
import { TwoFactorHomePrompt } from "@/components/auth/two-factor-prompt";
import { ComposePrompt } from "@/components/composer/compose-prompt";
import { TopBar } from "@/components/layout/top-bar";
import { PostList } from "@/components/post/post-list";
import { InlineAlert } from "@/components/ui";
import { postKeys, useFeed } from "@/hooks/use-posts";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/** The home feed (#173): every visible post, newest first, for guests and members. */
export default function Home() {
  const feed = useFeed();
  const { notice, dismissNotice } = useSession();
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <TopBar />
      {notice && (
        <View className="flex-row items-start gap-2 px-3 py-2">
          <InlineAlert tone="warning" announce className="flex-1">
            {notice}
          </InlineAlert>
          <DismissButton onPress={dismissNotice} />
        </View>
      )}
      <PostList
        query={feed}
        queryKey={postKeys.feed}
        context="feed"
        header={
          <View className="gap-3 pb-3">
            <TwoFactorHomePrompt />
            <ComposePrompt />
          </View>
        }
        empty={{
          icon: Sparkles,
          title: "It's quiet in here",
          description: "Join a few communities or be the first to start a conversation.",
        }}
      />
    </SafeAreaView>
  );
}

function DismissButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Dismiss"
      onPress={onPress}
      hitSlop={8}
      className="size-10 items-center justify-center"
    >
      <X size={18} color={colors["fg-muted"]} />
    </Pressable>
  );
}

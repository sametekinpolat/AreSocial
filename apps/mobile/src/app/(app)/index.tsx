import { useState } from "react";
import { Pressable, View } from "react-native";
import { Link, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogOut, Palette, PenLine, Sparkles, UsersRound, X } from "lucide-react-native";
import { PostList } from "@/components/post/post-list";
import { Avatar, Button, InlineAlert, Sheet, Text } from "@/components/ui";
import { useFeed } from "@/hooks/use-posts";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/** The home feed (#173): every visible post, newest first, for guests and members. */
export default function Home() {
  const feed = useFeed();
  const { notice, dismissNotice } = useSession();
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <FeedHeader />
      {notice && (
        <View className="flex-row items-start gap-2 px-3 pb-2">
          <InlineAlert tone="warning" className="flex-1">
            {notice}
          </InlineAlert>
          <DismissButton onPress={dismissNotice} />
        </View>
      )}
      <PostList
        query={feed}
        context="feed"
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
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onPress} hitSlop={8} className="size-10 items-center justify-center">
      <X size={18} color={colors["fg-muted"]} />
    </Pressable>
  );
}

/** Brand on the left; Communities, then "Log in" for guests or the account button, on the right. */
function FeedHeader() {
  const { status, user, signOut } = useSession();
  const [accountOpen, setAccountOpen] = useState(false);
  const handle = user?.username ? `u/${user.username}` : "Your account";

  return (
    <View className="h-14 flex-row items-center gap-3 px-4">
      <Text accessibilityRole="header" className="flex-1 font-display text-2xl text-tint-text tracking-tight">
        aresocial
      </Text>
      <CommunitiesButton />
      {status === "signed-in" ? (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="Account" onPress={() => setAccountOpen(true)} hitSlop={6}>
            <Avatar name={handle} uri={user?.image} size="sm" />
          </Pressable>
          <Sheet open={accountOpen} onClose={() => setAccountOpen(false)} title={handle}>
            <Text variant="muted">This phone is listed under Settings → Devices on the web, where you can sign it out remotely.</Text>
            {__DEV__ && (
              <Link href="/styleguide" asChild onPress={() => setAccountOpen(false)}>
                <Button block variant="soft" icon={Palette}>
                  Open the styleguide
                </Button>
              </Link>
            )}
            {__DEV__ && (
              <Link href="/editor-spike" asChild onPress={() => setAccountOpen(false)}>
                <Button block variant="soft" icon={PenLine}>
                  Open the editor test
                </Button>
              </Link>
            )}
            <Button
              block
              variant="outline"
              icon={LogOut}
              onPress={() => {
                setAccountOpen(false);
                void signOut();
              }}
            >
              Sign out
            </Button>
          </Sheet>
        </>
      ) : (
        <Button size="sm" onPress={() => router.push("/login")}>
          Log in
        </Button>
      )}
    </View>
  );
}

/** Opens the community directory (#163). */
function CommunitiesButton() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Communities"
      onPress={() => router.push("/communities")}
      hitSlop={6}
      className="size-10 items-center justify-center rounded-chip bg-surface-2 active:opacity-70"
    >
      <UsersRound size={20} color={colors.fg} />
    </Pressable>
  );
}

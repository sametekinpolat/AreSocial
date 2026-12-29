import { useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CalendarDays, Clock3, Flame, Sparkles, X } from "lucide-react-native";
import { HOME_FEED_TABS } from "@aresocial/shared/home-feed";
import { HOME_FEED_SORTS, type HomeFeedSort } from "@aresocial/shared/validations/api";
import { TwoFactorHomePrompt } from "@/components/auth/two-factor-prompt";
import { ComposePrompt } from "@/components/composer/compose-prompt";
import { TopBar } from "@/components/layout/top-bar";
import { PostList } from "@/components/post/post-list";
import { InlineAlert, SegmentedControl } from "@/components/ui";
import { postKeys, useFeed } from "@/hooks/use-posts";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

const TAB_ICONS = { new: Clock3, top: Flame, events: CalendarDays };
const EMPTY_ICONS = { ...TAB_ICONS, new: Sparkles };
const TABS = HOME_FEED_SORTS.map((value) => ({ value, label: HOME_FEED_TABS[value].label, icon: TAB_ICONS[value] }));

/** The home feeds (#173, #420), for guests and members: Latest, Top and Events, like the web's. */
export default function Home() {
  const [sort, setSort] = useState<HomeFeedSort>("new");
  const feed = useFeed(sort);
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
        queryKey={postKeys.homeFeed(sort)}
        context="feed"
        header={
          <View className="gap-3 pb-3">
            <TwoFactorHomePrompt />
            <ComposePrompt />
            <SegmentedControl label="Sort feed" value={sort} onChange={setSort} options={TABS} />
          </View>
        }
        empty={{ icon: EMPTY_ICONS[sort], ...HOME_FEED_TABS[sort].empty }}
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

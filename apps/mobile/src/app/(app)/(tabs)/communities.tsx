import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Clock3, CloudOff, Compass, Flame, Plus, Search, Sparkles, UserCheck } from "lucide-react-native";
import { CommunityCard } from "@/components/community/community-card";
import { TopBar } from "@/components/layout/top-bar";
import { Button, EmptyState, Input, SegmentedControl, Skeleton, Text } from "@/components/ui";
import { useCommunities } from "@/hooks/use-communities";
import { errorMessage } from "@/lib/errors";
import { toCommunityName, visibleCommunities, type DirectoryView } from "@/lib/communities";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/** The community directory (#163): search, Popular / New / Joined, join in place, start one. */
export default function CommunitiesScreen() {
  const { status } = useSession();
  const { colors } = useTheme();
  const directory = useCommunities();
  const [view, setView] = useState<DirectoryView>("popular");
  const [query, setQuery] = useState("");
  const signedIn = status === "signed-in";

  const all = useMemo(() => directory.data?.communities ?? [], [directory.data]);
  const visible = useMemo(() => visibleCommunities(all, view, query), [all, view, query]);
  const joinedCount = all.filter((c) => c.isMember).length;

  const create = (name = "") =>
    signedIn ? router.push({ pathname: "/create-community", params: name ? { name } : {} }) : router.push("/login");

  const views = [
    { value: "popular" as const, label: "Popular", icon: Flame },
    { value: "new" as const, label: "New", icon: Clock3 },
    ...(signedIn ? [{ value: "joined" as const, label: `Joined${joinedCount ? ` ${joinedCount}` : ""}`, icon: UserCheck }] : []),
  ];

  const header = (
    <View className="gap-3 pb-3">
      <View className="justify-center">
        <View pointerEvents="none" className="absolute left-3.5 z-10">
          <Search size={16} color={colors["fg-subtle"]} />
        </View>
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="Search communities"
          accessibilityLabel="Search communities"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          className="pl-10"
        />
      </View>
      <SegmentedControl label="Sort communities" value={view} onChange={setView} options={views} />
      <Pressable
        onPress={() => create()}
        accessibilityRole="button"
        className="flex-row items-center gap-3 rounded-card border border-dashed border-tint-line bg-tint-softer p-4 active:opacity-80"
      >
        <View className="size-11 items-center justify-center rounded-[16px] bg-tint">
          <Sparkles size={20} color={colors["tint-fg"]} />
        </View>
        <View className="flex-1">
          <Text className="font-body-semibold text-[15px] text-fg">Start a community</Text>
          <Text variant="small">It takes less than a minute.</Text>
        </View>
        <Plus size={20} color={colors["tint-text"]} />
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <TopBar />
      {directory.isPending ? (
        <View accessibilityLabel="Loading communities" className="gap-3 p-3">
          {header}
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 w-full rounded-card" />
          ))}
        </View>
      ) : directory.isError && !directory.data ? (
        <View className="flex-1 justify-center p-5">
          <EmptyState
            icon={CloudOff}
            tone="danger"
            title="Couldn't load communities"
            description={errorMessage(directory.error)}
            action={<Button onPress={() => void directory.refetch()}>Try again</Button>}
          />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <CommunityCard community={item} />}
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View className="h-3" />}
          contentContainerClassName="p-3 pb-10"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl refreshing={directory.isRefetching} onRefresh={() => void directory.refetch()} tintColor={colors.tint} />
          }
          ListEmptyComponent={
            query.trim() ? (
              <EmptyState
                icon={Search}
                title="Nothing matches"
                description={`No community matches “${query.trim()}”. Maybe it's waiting for you to start it?`}
                action={
                  toCommunityName(query) ? (
                    <Button icon={Plus} onPress={() => create(toCommunityName(query))}>
                      {`Create c/${toCommunityName(query)}`}
                    </Button>
                  ) : undefined
                }
              />
            ) : view === "joined" ? (
              <EmptyState
                icon={Compass}
                title="You haven't joined any yet"
                description="Join a few communities and their posts will fill your home feed."
                action={<Button onPress={() => setView("popular")}>Explore popular</Button>}
              />
            ) : (
              <EmptyState
                icon={Sparkles}
                title="No communities yet"
                description="Be the first to start one."
                action={
                  <Button icon={Plus} onPress={() => create()}>
                    New community
                  </Button>
                }
              />
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

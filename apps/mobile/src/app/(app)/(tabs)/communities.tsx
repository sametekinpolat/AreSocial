import { useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { COMMUNITY_SEARCH, noCommunityMatch } from "@aresocial/shared/communities";
import { Clock3, CloudOff, Compass, Flame, Plus, Search, Sparkles, UserCheck } from "lucide-react-native";
import { CommunityCard } from "@/components/community/community-card";
import { ListFooter } from "@/components/layout/list-footer";
import { TopBar } from "@/components/layout/top-bar";
import { Button, EmptyState, Input, SegmentedControl, Skeleton, Text } from "@/components/ui";
import { directoryKeys, useCommunitySearch, useDirectory, useJoinedDirectory } from "@/hooks/use-communities";
import { flattenPages, refreshFromTop } from "@/hooks/use-posts";
import { usePullRefresh } from "@/hooks/use-pull-refresh";
import { errorMessage } from "@/lib/errors";
import { searchRows, type DirectoryView } from "@/lib/communities";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/**
 * The community directory (#163): Popular and New in the server's order, page
 * by page, and Joined with every community you're in (#426), a search over
 * every community (#421), join in place, start one.
 */
export default function CommunitiesScreen() {
  const { status } = useSession();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [picked, setView] = useState<DirectoryView>("popular");
  const [query, setQuery] = useState("");
  const search = useCommunitySearch(query);
  const signedIn = status === "signed-in";

  // Signing out takes the Joined tab away.
  const view = picked === "joined" && !signedIn ? "popular" : picked;
  const sort = view === "new" ? "new" : "popular";
  const directory = useDirectory(sort);
  const joined = useJoinedDirectory();
  const open = view === "joined" ? joined : directory;

  const refreshControl = usePullRefresh(
    search.isActive ? search.refetch : view === "joined" ? joined.refetch : () => refreshFromTop(queryClient, directoryKeys.list(sort))
  );
  const rows = useMemo(() => {
    if (search.isActive) return searchRows(search.data?.communities ?? [], view);
    return view === "joined" ? (joined.data ?? []) : flattenPages(directory.data);
  }, [view, search.isActive, search.data, joined.data, directory.data]);
  /** Popular or New is on screen, so there may be more to load. */
  const paged = !search.isActive && view !== "joined";
  const none = search.isSettled && rows.length === 0 ? noCommunityMatch(search.q, search.data?.nameCheck ?? null) : null;
  const joinedCount = joined.data?.length;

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

  const loading = (label: string) => (
    <View accessible accessibilityLabel={label} className="gap-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-40 w-full rounded-card" />
      ))}
    </View>
  );
  const failed = (title: string, error: unknown, retry: () => void) => (
    <EmptyState
      icon={CloudOff}
      tone="danger"
      title={title}
      description={errorMessage(error)}
      action={<Button onPress={retry}>Try again</Button>}
    />
  );

  const empty = search.isActive ? (
    search.error ? (
      failed(COMMUNITY_SEARCH.error, search.error, () => void search.refetch())
    ) : none ? (
      <EmptyState
        icon={Search}
        title="Nothing matches"
        description={none.description}
        action={
          none.offer ? (
            <Button icon={Plus} onPress={() => create(none.offer)}>
              {`Create c/${none.offer}`}
            </Button>
          ) : undefined
        }
      />
    ) : (
      loading("Searching communities")
    )
  ) : open.isPending ? (
    loading("Loading communities")
  ) : open.isError ? (
    failed("Couldn't load communities", open.error, () => void open.refetch())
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
  );

  // One list for every state, so the search box keeps its focus while results come and go.
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <TopBar />
      <FlatList
        testID="communities"
        data={rows}
        keyExtractor={(row) => (typeof row === "string" ? row : row.id)}
        renderItem={({ item }) =>
          typeof item === "string" ? (
            <Text accessibilityRole="header" className="font-display-semibold text-lg text-fg">
              {item}
            </Text>
          ) : (
            <CommunityCard community={item} />
          )
        }
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View className="h-3" />}
        contentContainerClassName="p-3 pb-10"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={refreshControl}
        ListEmptyComponent={empty}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (!paged || !directory.hasNextPage || directory.isFetchingNextPage || directory.isError) return;
          void directory.fetchNextPage();
        }}
        ListFooterComponent={
          search.isActive && search.data?.more ? (
            <Text variant="small" className="pt-4 text-center">
              {COMMUNITY_SEARCH.more}
            </Text>
          ) : paged && rows.length > 0 ? (
            <ListFooter query={directory} loading="Loading more communities" />
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

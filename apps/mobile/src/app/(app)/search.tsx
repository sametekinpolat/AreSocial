import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams, useNavigation } from "expo-router";
import { Clock, CloudOff, FileText, Flame, MessageSquare, Search, SearchX, Sparkles, Users, UsersRound, X, type LucideIcon } from "lucide-react-native";
import type { CommentSearchHit, CommunitySearchHit, PostSearchHit, SearchResponse, UserSearchHit } from "@aresocial/shared/api";
import { formatKarma, formatTotal } from "@aresocial/shared/format";
import { SEARCH_LIMITS, SEARCH_TYPES, parseSearchParams, type SearchSort, type SearchType } from "@aresocial/shared/validations/search";
import { CommunityCard } from "@/components/community/community-card";
import { PostCard } from "@/components/post/post-card";
import { Highlighted } from "@/components/search/search-overlay";
import { Avatar, Button, Card, Chip, EmptyState, RelativeTime, Skeleton, Text, UserBadge } from "@/components/ui";
import { canSearch, normalizeQuery, useRecentSearches, useSearchResults } from "@/hooks/use-search";
import { errorMessage } from "@/lib/errors";
import { postRoute } from "@/lib/routes";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

const TYPES: Record<SearchType, { label: string; icon: LucideIcon }> = {
  posts: { label: "Posts", icon: FileText },
  comments: { label: "Comments", icon: MessageSquare },
  communities: { label: "Communities", icon: UsersRound },
  users: { label: "People", icon: Users },
};

/** "Top" means something different for each type, so the label says what, like the web. */
const SORT_LABELS: Record<SearchType, Record<SearchSort, string>> = {
  posts: { relevance: "Relevance", new: "New", top: "Top" },
  comments: { relevance: "Relevance", new: "New", top: "Top" },
  communities: { relevance: "Relevance", new: "New", top: "Most members" },
  users: { relevance: "Relevance", new: "Newest", top: "Most karma" },
};
const SORT_ICONS: Record<SearchSort, LucideIcon> = { relevance: Sparkles, new: Clock, top: Flame };

type Hit = PostSearchHit | CommentSearchHit | CommunitySearchHit | UserSearchHit;

/** Runs `clear` when the signed-in account leaves. The screen stays open then, also behind others (#430). */
function useWhenAccountLeaves(clear: () => void) {
  const id = useSession().user?.id;
  const last = useRef(id);
  useEffect(() => {
    const before = last.current;
    last.current = id;
    if (before && before !== id) clear();
  });
}

/**
 * Search results (#268), the web's search page on a phone: posts, comments,
 * communities and people with counts, and the web's sorts. Everything is in
 * the route's params (`/search?q=&type=&sort=&community=`), so a deep link
 * opens the same results (#272). More results load at the end of the list.
 */
export default function SearchScreen() {
  const raw = useLocalSearchParams<{ q?: string; type?: string; sort?: string; community?: string }>();
  const params = parseSearchParams(raw);
  // `router.setParams` would change the screen in front, which may be another one.
  const navigation = useNavigation<{ setParams(params: Record<string, string | undefined>): void }>();
  useWhenAccountLeaves(() => navigation.setParams({ q: "", type: undefined, sort: undefined, community: undefined }));
  const results = useSearchResults({ q: params.q, type: params.type, sort: params.sort, community: params.community });
  const first = results.data?.pages[0];
  const scope = first?.community?.name ?? params.community ?? null;
  const type: SearchType = first?.type ?? (scope ? "posts" : params.type);
  const items: Hit[] = results.data?.pages.flatMap((p) => p.items as Hit[]) ?? [];
  const tooShort = params.q.length > 0 && !canSearch(params.q);

  const go = (next: Partial<{ q: string; type: SearchType; sort: SearchSort; community: string | undefined }>) =>
    router.setParams({ q: params.q, type: params.type, sort: params.sort, community: params.community, ...next });

  const header = (
    <View className="gap-3 pb-3">
      <SearchField initial={params.q} onSubmit={(q) => go({ q })} />
      {scope && (
        <View className="flex-row">
          <Chip tone="tint" selected icon={X} label={`in c/${scope}`} accessibilityLabel={`Search everywhere, not only in c/${scope}`} onPress={() => go({ community: undefined })} />
        </View>
      )}
      <View accessibilityRole="tablist" className="flex-row flex-wrap gap-2">
        {SEARCH_TYPES.filter((t) => !scope || t === "posts" || t === "comments").map((t) => (
          <Chip
            key={t}
            icon={TYPES[t].icon}
            label={first && canSearch(params.q) ? `${TYPES[t].label} ${formatTotal(first.counts[t], first.more?.[t])}` : TYPES[t].label}
            selected={type === t}
            accessibilityRole="tab"
            onPress={() => go({ type: t })}
          />
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {(["relevance", "new", "top"] as const).map((s) => (
          <Chip key={s} tone="neutral" icon={SORT_ICONS[s]} label={SORT_LABELS[type][s]} selected={params.sort === s} onPress={() => go({ sort: s })} />
        ))}
      </View>
      {first && canSearch(params.q) && (
        <Text variant="small">
          {formatTotal(first.total, first.more?.[first.type])} {first.total === 1 ? "result" : "results"} for “{params.q}”
        </Text>
      )}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: "Search" }} />
      <FlatList
        testID="search-results"
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ResultRow type={type} item={item} />}
        ItemSeparatorComponent={() => <View className="h-3" />}
        contentContainerStyle={{ padding: 12, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        onEndReached={() => results.hasNextPage && !results.isFetchingNextPage && void results.fetchNextPage()}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          !params.q || tooShort ? (
            <EmptyState icon={Search} title="Search AreSocial" description={`Type at least ${SEARCH_LIMITS.queryMin} characters to find posts, comments, communities and people.`} />
          ) : results.isPending ? (
            <View accessibilityLabel="Loading results" className="gap-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-28 w-full rounded-card" />
              ))}
            </View>
          ) : results.isError ? (
            <EmptyState
              icon={CloudOff}
              tone="danger"
              title="Search isn't available right now"
              description={errorMessage(results.error)}
              action={<Button onPress={() => void results.refetch()}>Try again</Button>}
            />
          ) : (
            <EmptyState
              icon={SearchX}
              title={`No ${TYPES[type].label.toLowerCase()} match “${params.q}”`}
              description={scope ? "Try searching everywhere, or use different words." : "Try different or fewer words, or another tab."}
              action={scope ? <Button variant="soft" onPress={() => go({ community: undefined })}>Search everywhere</Button> : undefined}
            />
          )
        }
        ListFooterComponent={results.isFetchingNextPage ? <ActivityIndicator className="py-4" /> : undefined}
      />
    </>
  );
}

/** The search box at the top of the results; submitting replaces the query. */
function SearchField({ initial, onSubmit }: { initial: string; onSubmit: (q: string) => void }) {
  const { colors } = useTheme();
  const recent = useRecentSearches();
  const [value, setValue] = useState(initial);
  useWhenAccountLeaves(() => setValue(""));
  const submit = () => {
    const q = normalizeQuery(value);
    if (!q) return;
    recent.add(q);
    onSubmit(q);
  };
  return (
    <View accessibilityRole="search" className="h-11 flex-row items-center gap-2 rounded-chip bg-surface-2 px-4">
      <Search size={18} color={colors["fg-subtle"]} />
      <TextInput
        accessibilityLabel="Search"
        placeholder="Search posts, people or communities…"
        placeholderTextColor={colors["fg-subtle"]}
        selectionColor={colors.tint}
        value={value}
        onChangeText={setValue}
        maxLength={SEARCH_LIMITS.queryMax}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={submit}
        className="h-11 flex-1 font-body text-[15px] text-fg"
      />
      {value.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setValue("")} hitSlop={8}>
          <X size={18} color={colors["fg-subtle"]} />
        </Pressable>
      )}
    </View>
  );
}

function ResultRow({ type, item }: { type: SearchResponse["type"]; item: Hit }) {
  switch (type) {
    case "posts":
      return <PostCard post={item as PostSearchHit} />;
    case "comments":
      return <CommentHit hit={item as CommentSearchHit} />;
    case "communities": {
      const c = item as CommunitySearchHit;
      return <CommunityCard community={{ ...c, isClosed: false, isMember: c.joined, isOwner: c.owned }} />;
    }
    case "users":
      return <UserHit user={item as UserSearchHit} />;
  }
}

function CommentHit({ hit }: { hit: CommentSearchHit }) {
  const author = hit.author.username ? `u/${hit.author.username}` : "[deleted]";
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push(postRoute(hit.post.id, hit.id))} className="active:opacity-80">
      <Card className="gap-2 p-4">
        <View className="flex-row items-center gap-2">
          <Avatar name={hit.author.username ?? "?"} uri={hit.author.image} size="xs" />
          <Text numberOfLines={1} className="flex-1 font-body text-xs text-fg-muted">
            <Text className="font-body-semibold text-xs text-fg">{author}</Text>
            {hit.author.badge && <UserBadge badge={hit.author.badge} className="ml-1" />} · c/{hit.post.communityName} · <RelativeTime date={hit.createdAt} />
          </Text>
        </View>
        <Highlighted segments={hit.snippet} className="font-body text-sm leading-5 text-fg-muted" />
        <Text numberOfLines={1} className="font-body-semibold text-xs text-tint-text">
          On “{hit.post.title}”
        </Text>
      </Card>
    </Pressable>
  );
}

function UserHit({ user }: { user: UserSearchHit }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`u/${user.username}`} onPress={() => router.push({ pathname: "/u/[username]", params: { username: user.username } })} className="active:opacity-80">
      <Card className="flex-row items-center gap-3 p-3">
        <Avatar name={user.username} uri={user.image} size="md" />
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="font-body-semibold text-[15px] text-fg">
            u/{user.username}
            {user.badge && <UserBadge badge={user.badge} className="ml-1" />}
          </Text>
          <Text numberOfLines={1} variant="small">
            {user.name ? `${user.name} · ` : ""}
            {formatKarma(user.karma)} karma
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

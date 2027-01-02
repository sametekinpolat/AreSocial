import { useEffect, useState } from "react";
import { Animated, Modal, Pressable, ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArrowLeft, Clock, FileText, Search, X } from "lucide-react-native";
import type { HighlightSegment, SearchSuggestionsResponse } from "@aresocial/shared/api";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { formatCount } from "@aresocial/shared/format";
import { SEARCH_LIMITS } from "@aresocial/shared/validations/search";
import { Avatar, Skeleton, Text, ToastViewport } from "@/components/ui";
import { canSearch, normalizeQuery, useRecentSearches, useSuggestions } from "@/hooks/use-search";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";

/** Matched words in bold, like the web's HighlightedText. */
export function Highlighted({ segments, className }: { segments: HighlightSegment[]; className?: string }) {
  return (
    <Text numberOfLines={2} className={className}>
      {segments.map((s, i) =>
        s.match ? (
          <Text key={i} className="font-body-bold text-fg">
            {s.text}
          </Text>
        ) : (
          s.text
        )
      )}
    </Text>
  );
}

/** Opens the search results screen. */
export function openSearch(q: string, community?: string | null) {
  router.push({ pathname: "/search", params: community ? { q, community } : { q } });
}

/**
 * Phone search, like the web's on mobile (#268): the top bar's search button
 * drops a full-screen panel from the top with the field focused. While typing
 * it suggests communities, people and posts; Enter or "See all results"
 * opens the results screen. Before typing it shows recent searches, kept on
 * this device. On a community's page the first row searches inside it.
 */
export function SearchOverlay({ open, onClose, community = null }: { open: boolean; onClose: () => void; community?: string | null }) {
  const { height } = useWindowDimensions();
  const [slide] = useState(() => new Animated.Value(-height));
  useEffect(() => {
    if (open) {
      slide.setValue(-height);
      Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    }
  }, [open, height, slide]);

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={{ flex: 1, transform: [{ translateY: slide }] }}>
        <SearchPanel onClose={onClose} community={community} />
      </Animated.View>
      {open && <ToastViewport />}
    </Modal>
  );
}

function SearchPanel({ onClose, community }: { onClose: () => void; community: string | null }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [value, setValue] = useState("");
  const q = normalizeQuery(value);
  const suggestions = useSuggestions(value, community);
  const recent = useRecentSearches();

  const go = (action: () => void, remember?: string) => {
    if (remember) recent.add(remember);
    onClose();
    action();
  };
  const searchAll = (query: string, scope?: string | null) => go(() => openSearch(query, scope), query);

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <View accessibilityRole="search" className="flex-row items-center gap-2 border-b border-line px-2 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close search"
          onPress={onClose}
          hitSlop={4}
          className="size-10 items-center justify-center rounded-chip active:bg-surface-2"
        >
          <ArrowLeft size={22} color={colors.fg} />
        </Pressable>
        <View className="h-11 flex-1 flex-row items-center gap-2 rounded-chip bg-surface-2 px-4">
          <Search size={18} color={colors["fg-subtle"]} />
          <TextInput
            autoFocus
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
            onSubmitEditing={() => q && searchAll(q)}
            className="h-11 flex-1 font-body text-[15px] text-fg"
          />
          {value.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setValue("")} hitSlop={13}>
              <X size={18} color={colors["fg-subtle"]} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 8, paddingBottom: insets.bottom + 24 }}>
        {!canSearch(q) ? (
          <>
            {recent.list.length > 0 ? (
              <View>
                <View className="flex-row items-center justify-between pl-2.5">
                  <GroupLabel>Recent</GroupLabel>
                  <Pressable accessibilityRole="button" onPress={recent.clear} className="h-11 justify-center px-2.5">
                    <Text className="font-body-semibold text-xs text-tint-text">Clear</Text>
                  </Pressable>
                </View>
                {recent.list.map((r) => (
                  <Row key={r} label={`Search for ${r}`} onPress={() => searchAll(r)}>
                    <Clock size={18} color={colors["fg-subtle"]} />
                    <Text numberOfLines={1} className="flex-1 font-body text-[15px] text-fg">
                      {r}
                    </Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${r} from recent searches`} onPress={() => recent.remove(r)} hitSlop={14}>
                      <X size={16} color={colors["fg-subtle"]} />
                    </Pressable>
                  </Row>
                ))}
              </View>
            ) : null}
            <Text className="px-4 py-6 text-center font-body text-sm text-fg-muted">
              Type at least {SEARCH_LIMITS.queryMin} characters to search communities, people and posts.
            </Text>
          </>
        ) : (
          <>
            {community && (
              <Row label={`Search in c/${community}`} onPress={() => searchAll(q, community)}>
                <Search size={18} color={colors["tint-text"]} />
                <Text numberOfLines={1} className="flex-1 font-body-semibold text-[15px] text-fg">
                  Search in c/{community}
                </Text>
              </Row>
            )}
            {suggestions.data ? (
              <SuggestionGroups data={suggestions.data} q={q} go={go} />
            ) : suggestions.isError ? (
              <Text className="px-4 py-3 font-body text-sm text-danger">{errorMessage(suggestions.error)}</Text>
            ) : (
              <View accessibilityLabel="Searching" className="gap-3 px-2.5 py-2">
                {[0, 1, 2].map((i) => (
                  <View key={i} className="flex-row items-center gap-3">
                    <Skeleton className="size-8 rounded-full" />
                    <Skeleton className="h-3.5 w-2/3" />
                  </View>
                ))}
              </View>
            )}
            <View className="mt-1 border-t border-line pt-1">
              <Row label={`See all results for ${q}`} onPress={() => searchAll(q)}>
                <Search size={18} color={colors["fg-muted"]} />
                <Text numberOfLines={1} className="flex-1 font-body-semibold text-[15px] text-fg">
                  See all results for “{q}”
                </Text>
              </Row>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function SuggestionGroups({ data, q, go }: { data: SearchSuggestionsResponse; q: string; go: (action: () => void, remember?: string) => void }) {
  const { colors } = useTheme();
  if (data.communities.length + data.users.length + data.posts.length === 0) {
    return <Text className="px-4 py-3 font-body text-sm text-fg-muted">No quick matches for “{q}”. Try the full search.</Text>;
  }
  return (
    <>
      {data.communities.length > 0 && <GroupLabel>Communities</GroupLabel>}
      {data.communities.map((c) => (
        <Row key={c.name} label={`c/${c.name}`} onPress={() => go(() => router.push({ pathname: "/communities/[name]", params: { name: c.name } }), q)}>
          <Avatar name={c.name} shape="squircle" size="sm" color={resolveCommunityColor(c.name)} />
          <View className="min-w-0 flex-1">
            <Text numberOfLines={1} className="font-body-semibold text-[15px] text-fg">
              c/{c.name}
            </Text>
            <Text numberOfLines={1} className="font-body text-xs text-fg-muted">
              {formatCount(c.memberCount)} {c.memberCount === 1 ? "member" : "members"}
              {c.isNsfw && " · NSFW"}
            </Text>
          </View>
        </Row>
      ))}
      {data.users.length > 0 && <GroupLabel>People</GroupLabel>}
      {data.users.map((u) => (
        <Row key={u.username} label={`u/${u.username}`} onPress={() => go(() => router.push({ pathname: "/u/[username]", params: { username: u.username } }), q)}>
          <Avatar name={u.username} uri={u.image} size="sm" />
          <View className="min-w-0 flex-1">
            <Text numberOfLines={1} className="font-body-semibold text-[15px] text-fg">
              u/{u.username}
            </Text>
            {u.name && (
              <Text numberOfLines={1} className="font-body text-xs text-fg-muted">
                {u.name}
              </Text>
            )}
          </View>
        </Row>
      ))}
      {data.posts.length > 0 && <GroupLabel>Posts</GroupLabel>}
      {data.posts.map((p) => (
        <Row
          key={p.id}
          label={p.title.map((s) => s.text).join("")}
          onPress={() => go(() => router.push({ pathname: "/posts/[id]", params: { id: p.id } }), q)}
        >
          <View className="size-8 items-center justify-center rounded-full bg-surface-2">
            <FileText size={16} color={colors["fg-muted"]} />
          </View>
          <View className="min-w-0 flex-1">
            <Highlighted segments={p.title} className="font-body-medium text-sm text-fg-muted" />
            <Text numberOfLines={1} className="font-body text-xs text-fg-subtle">
              c/{p.communityName}
            </Text>
          </View>
        </Row>
      ))}
    </>
  );
}

function GroupLabel({ children }: { children: string }) {
  return <Text className="px-2.5 pb-0.5 pt-2 font-body-bold text-xs uppercase tracking-[1.4px] text-fg-subtle">{children}</Text>;
}

function Row({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="min-h-11 flex-row items-center gap-3 rounded-[13px] px-2.5 py-2 active:bg-surface-2">
      {children}
    </Pressable>
  );
}

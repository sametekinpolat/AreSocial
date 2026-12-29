import {
  keepPreviousData,
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { router } from "expo-router";
import type { CommunitiesResponse, CommunityListItem, CommunityResponse, MembershipResponse, Page } from "@aresocial/shared/api";
import { byMembers } from "@aresocial/shared/communities";
import type { CommunityDirectorySort } from "@aresocial/shared/validations/api";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { reloadMyCommunities } from "./use-my-communities";
import { notificationKeys } from "./use-notifications";
import { communityKeys, nextCursor } from "./use-posts";
import { useRefreshOwnProfile } from "./use-profile";
import { canSearch, normalizeQuery, SUGGEST_DELAY_MS, updateSearchResults, useDebounced } from "./use-search";

/**
 * Communities (#163): the directory and its search, joining and leaving, creating and
 * inviting. Membership changes at once everywhere it shows (directory, search
 * and community page); the server's answer corrects it, a failure puts it back.
 */

/** Every view of the directory and its search start with it, so one refresh reaches them all. */
export const directoryKey = ["communities", "directory"] as const;
export const directoryKeys = {
  list: (sort: CommunityDirectorySort) => [...directoryKey, "list", sort] as const,
  joined: [...directoryKey, "joined"] as const,
};

/** Popular and New (#426), in the server's order, a page at a time like on the web. */
export function useDirectory(sort: CommunityDirectorySort) {
  return useInfiniteQuery({
    queryKey: directoryKeys.list(sort),
    queryFn: async ({ pageParam }): Promise<Page<CommunityListItem>> => {
      const page = await api.communities.list(sort, pageParam);
      return { items: page.communities, nextCursor: page.nextCursor };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor<CommunityListItem>,
  });
}

/** One you just left is still in the list until it reloads. */
const stillJoined = ({ communities }: CommunitiesResponse) => communities.filter((c) => c.isMember).sort(byMembers);

/** Joined (#426): every community you're in, closed ones included. Nothing for guests. */
export function useJoinedDirectory() {
  const { status } = useSession();
  return useQuery({
    queryKey: directoryKeys.joined,
    queryFn: () => api.communities.joined(),
    enabled: status === "signed-in",
    select: stillJoined,
  });
}

/** Under the directory's key, so what refreshes or changes the directory reaches the searches too. */
const searchKey = (q: string) => [...directoryKey, "search", q] as const;

/**
 * Searches every community for what is typed (#421), after a pause. The last
 * results stay up while the next load; `isSettled` says these are for `q`.
 */
export function useCommunitySearch(raw: string) {
  const q = normalizeQuery(raw);
  const asked = useDebounced(q, SUGGEST_DELAY_MS);
  const search = useQuery({
    queryKey: searchKey(asked),
    queryFn: () => api.communities.search(asked),
    enabled: canSearch(asked),
    placeholderData: keepPreviousData,
  });
  const isCurrent = asked === q;
  return {
    q,
    isActive: canSearch(q),
    data: search.data,
    isSettled: isCurrent && !!search.data && !search.isPlaceholderData,
    error: isCurrent && search.isError && !search.data ? search.error : null,
    refetch: search.refetch,
  };
}

/** The community that already has a name the server refused (#421), if it can be opened. */
export function useNameHolder({ error, variables }: { error: unknown; variables?: { name: string } }) {
  const name = variables?.name ?? "";
  const { data } = useQuery({
    queryKey: searchKey(name),
    queryFn: () => api.communities.search(name),
    enabled: isApiError(error, "CONFLICT"),
    // An answer from before the refusal could still call the name free.
    staleTime: 0,
  });
  return data?.communities.find((c) => c.name.toLowerCase() === name.toLowerCase())?.name;
}

/** Writes membership into the directory, its searches, search results (#427) and the community page's cache. */
export function setCachedMembership(queryClient: QueryClient, name: string, state: MembershipResponse) {
  const same = (n: string) => n.toLowerCase() === name.toLowerCase();
  const apply = (c: CommunityListItem) => (same(c.name) ? { ...c, isMember: state.isMember, memberCount: state.memberCount } : c);
  queryClient.setQueriesData<CommunitiesResponse | InfiniteData<Page<CommunityListItem>>>({ queryKey: directoryKey }, (data) => {
    if (!data) return data;
    if ("pages" in data) return { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(apply) })) };
    return { ...data, communities: data.communities.map(apply) };
  });
  updateSearchResults(queryClient, "communities", (hit) =>
    same(hit.name) ? { ...hit, joined: state.isMember, memberCount: state.memberCount } : hit
  );
  queryClient.setQueryData<CommunityResponse>(communityKeys.detail(name), (data) =>
    data
      ? {
          ...data,
          community: { ...data.community, memberCount: state.memberCount },
          viewer: { ...data.viewer, isMember: state.isMember },
        }
      : data
  );
}

const membershipKey = (name: string) => ["membership", name.toLowerCase()] as const;

/** Whether joining or leaving this community is still being saved. */
export const useIsChangingMembership = (name: string) => useIsMutating({ mutationKey: membershipKey(name) }) > 0;

/**
 * Join / leave one community. `current` is what the screen shows now.
 * Guests are sent to sign in instead. The key ties it to its community, like
 * `useVotePost` (#361), so two cards of one community send one request at a time.
 */
export function useMembership(name: string, current: MembershipResponse) {
  const queryClient = useQueryClient();
  const { status } = useSession();
  const toast = useToast();
  const refreshOwnProfile = useRefreshOwnProfile();

  const mutationKey = membershipKey(name);
  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ next }: { next: MembershipResponse; previous: MembershipResponse }) => api.communities.setMembership(name, next.isMember),
    onMutate: ({ next }) => setCachedMembership(queryClient, name, next),
    onSuccess: (state) => {
      setCachedMembership(queryClient, name, state);
      const message = state.isMember ? `Joined c/${name}` : `Left c/${name}`;
      toast(message, "success");
      // The home feed and post lists don't depend on membership today, but
      // the composer (#180) will: refresh what's cached for this community.
      void queryClient.invalidateQueries({ queryKey: communityKeys.detail(name) });
      // The sidebar's "My communities", and the directory's Joined. Popular and
      // New keep their order while you look at them.
      void reloadMyCommunities(queryClient);
      void queryClient.invalidateQueries({ queryKey: directoryKeys.joined });
      // Joining answers an open invite (#459).
      if (state.isMember) void queryClient.invalidateQueries({ queryKey: notificationKeys.lists });
      refreshOwnProfile();
    },
    onError: (error, { previous }) => {
      setCachedMembership(queryClient, name, previous);
      toast(errorMessage(error), "danger");
      // The screen was out of date, e.g. closed or banned since it loaded (#401).
      void queryClient.invalidateQueries({ queryKey: communityKeys.detail(name) });
    },
  });

  const isPending = useIsChangingMembership(name);

  function setMember(member: boolean) {
    if (status !== "signed-in") {
      router.push("/login");
      return;
    }
    if (isPending || member === current.isMember) return;
    const next = { isMember: member, memberCount: Math.max(0, current.memberCount + (member ? 1 : -1)) };
    mutation.mutate({ next, previous: current });
  }

  return { setMember, isPending };
}

export function useCreateCommunity() {
  const refreshOwnProfile = useRefreshOwnProfile();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; description?: string }) => api.communities.create(input),
    onSuccess: () => {
      refreshOwnProfile();
      // You're its first member: the sidebar and the composer's picker list it.
      void reloadMyCommunities(queryClient);
      return queryClient.invalidateQueries({ queryKey: directoryKey });
    },
  });
}

export function useInvite(name: string) {
  return useMutation({ mutationFn: (username: string) => api.communities.invite(name, username) });
}

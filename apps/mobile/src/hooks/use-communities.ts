import { AccessibilityInfo } from "react-native";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { CommunitiesResponse, CommunityResponse, MembershipResponse } from "@aresocial/shared/api";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { myCommunitiesKey } from "./use-my-communities";
import { communityKeys } from "./use-posts";
import { useRefreshOwnProfile } from "./use-profile";

/**
 * Communities (#163): the directory, joining and leaving, creating and
 * inviting. Membership changes at once everywhere it shows (directory and
 * community page); the server's answer corrects it, a failure puts it back.
 */

export const directoryKey = ["communities", "directory"] as const;

export function useCommunities() {
  return useQuery({ queryKey: directoryKey, queryFn: () => api.communities.list() });
}

/** Writes membership into the directory and the community page's cache. */
export function setCachedMembership(queryClient: QueryClient, name: string, state: MembershipResponse) {
  const same = (n: string) => n.toLowerCase() === name.toLowerCase();
  queryClient.setQueryData<CommunitiesResponse>(directoryKey, (data) =>
    data
      ? { ...data, communities: data.communities.map((c) => (same(c.name) ? { ...c, isMember: state.isMember, memberCount: state.memberCount } : c)) }
      : data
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

/**
 * Join / leave one community. `current` is what the screen shows now.
 * Guests are sent to sign in instead.
 */
export function useMembership(name: string, current: MembershipResponse) {
  const queryClient = useQueryClient();
  const { status } = useSession();
  const toast = useToast();
  const refreshOwnProfile = useRefreshOwnProfile();

  const mutation = useMutation({
    mutationFn: ({ next }: { next: MembershipResponse; previous: MembershipResponse }) => api.communities.setMembership(name, next.isMember),
    onMutate: ({ next }) => setCachedMembership(queryClient, name, next),
    onSuccess: (state) => {
      setCachedMembership(queryClient, name, state);
      const message = state.isMember ? `Joined c/${name}` : `Left c/${name}`;
      toast(message, "success");
      AccessibilityInfo.announceForAccessibility(message);
      // The home feed and post lists don't depend on membership today, but
      // the composer (#180) will: refresh what's cached for this community.
      void queryClient.invalidateQueries({ queryKey: communityKeys.detail(name) });
      // The sidebar's "My communities".
      void queryClient.invalidateQueries({ queryKey: myCommunitiesKey });
      refreshOwnProfile();
    },
    onError: (error, { previous }) => {
      setCachedMembership(queryClient, name, previous);
      toast(errorMessage(error), "danger");
      // The screen was out of date, e.g. closed or banned since it loaded (#401).
      void queryClient.invalidateQueries({ queryKey: communityKeys.detail(name) });
    },
  });

  function setMember(member: boolean) {
    if (status !== "signed-in") {
      router.push("/login");
      return;
    }
    if (mutation.isPending || member === current.isMember) return;
    const next = { isMember: member, memberCount: Math.max(0, current.memberCount + (member ? 1 : -1)) };
    mutation.mutate({ next, previous: current });
  }

  return { setMember, isPending: mutation.isPending };
}

export function useCreateCommunity() {
  const refreshOwnProfile = useRefreshOwnProfile();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; description?: string }) => api.communities.create(input),
    onSuccess: () => {
      refreshOwnProfile();
      // You're its first member: the sidebar and the composer's picker list it.
      void queryClient.invalidateQueries({ queryKey: myCommunitiesKey });
      return queryClient.invalidateQueries({ queryKey: directoryKey });
    },
  });
}

export function useInvite(name: string) {
  return useMutation({ mutationFn: (username: string) => api.communities.invite(name, username) });
}

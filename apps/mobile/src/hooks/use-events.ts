import { useIsMutating, useMutation, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { CommunityResponse, Page, RsvpResponse } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { communityKeys, postKeys } from "./use-posts";
import { useRefreshOwnProfile } from "./use-profile";
import { updateSearchResults } from "./use-search";

/**
 * Events (#163): RSVP and scheduling. An RSVP shows at once on every cached
 * copy (the announcement post in any list, search or on its page, and the
 * community's upcoming events); the server's count then corrects it.
 */

export type RsvpState = { going: boolean; participantCount: number };

/** Writes an RSVP into every cached post carrying the event and every cached community page. */
export function setCachedRsvp(queryClient: QueryClient, eventId: string, state: RsvpState) {
  const patchPost = <T extends FeedPostData>(post: T): T =>
    post.event?.id === eventId
      ? { ...post, event: { ...post.event, isParticipating: state.going, participantCount: state.participantCount } }
      : post;
  queryClient.setQueriesData<InfiniteData<Page<FeedPostData>>>({ queryKey: ["posts"] }, (data) =>
    data ? { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(patchPost) })) } : data
  );
  queryClient.setQueriesData<FeedPostData>({ queryKey: ["post"] }, (post) => (post ? patchPost(post) : post));
  updateSearchResults(queryClient, "posts", patchPost);
  queryClient.setQueriesData<CommunityResponse>({ queryKey: ["community"] }, (data) =>
    data?.events.some((e) => e.id === eventId)
      ? {
          ...data,
          events: data.events.map((e) =>
            e.id === eventId ? { ...e, isParticipating: state.going, participantCount: state.participantCount } : e
          ),
        }
      : data
  );
}

/** RSVP or cancel. The key ties it to its event, like `useVotePost` (#361). */
export function useRsvp(event: { id: string; isParticipating: boolean; participantCount: number }) {
  const queryClient = useQueryClient();
  const { status } = useSession();
  const toast = useToast();

  const mutationKey = ["rsvp", event.id];
  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ next }: { next: RsvpState; previous: RsvpState }) => api.events.rsvp(event.id, next.going),
    onMutate: ({ next }) => setCachedRsvp(queryClient, event.id, next),
    onSuccess: (state: RsvpResponse) => {
      setCachedRsvp(queryClient, event.id, state);
      const message = state.going ? "You're going! 🎉" : "You're no longer going";
      toast(message, "success");
    },
    onError: (error, { previous }) => {
      setCachedRsvp(queryClient, event.id, previous);
      toast(errorMessage(error), "danger");
      // It ended or is gone: load the upcoming events again, so it leaves the list (#482).
      if (isApiError(error, "CONFLICT") || isApiError(error, "NOT_FOUND")) {
        void queryClient.invalidateQueries({ queryKey: ["community"] });
      }
    },
  });

  const isPending = useIsMutating({ mutationKey }) > 0;

  function toggle() {
    if (status !== "signed-in") {
      router.push("/login");
      return;
    }
    if (isPending) return;
    const previous = { going: event.isParticipating, participantCount: event.participantCount };
    const next = {
      going: !previous.going,
      participantCount: Math.max(0, previous.participantCount + (previous.going ? -1 : 1)),
    };
    mutation.mutate({ next, previous });
  }

  return { toggle, isPending };
}

/** Schedules an event; refreshes the community page, its post lists and your profile so the announcement shows. */
export function useCreateEvent(name: string) {
  const refreshOwnProfile = useRefreshOwnProfile();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.communities.createEvent>[1]) =>
      api.communities.createEvent(name, input),
    onSuccess: () => {
      refreshOwnProfile({ posts: true });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: communityKeys.detail(name) }),
        queryClient.invalidateQueries({ queryKey: ["posts", "community", name] }),
        queryClient.invalidateQueries({ queryKey: postKeys.feed }),
      ]);
    },
  });
}

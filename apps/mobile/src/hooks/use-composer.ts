import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import type { Page } from "@aresocial/shared/api";
import {
  isAbort,
  LINK_PREVIEW_DEBOUNCE_MS,
  lookupLinkPreview,
  UploadError,
  type LinkPreviewLookup,
  type UploadState,
} from "@aresocial/shared/composer";
import type { FeedPostData, LinkPreview } from "@aresocial/shared/posts";
import { api } from "@/lib/api";
import { uploader, type PickedFile } from "@/lib/uploads";
import { useSession } from "@/providers/session";
import { myCommunitiesKey } from "./use-my-communities";
import { patchCachedPost, postKeys } from "./use-posts";
import { useRefreshOwnProfile } from "./use-profile";
import { removeSearchedPost } from "./use-search";

/** The composer's server side (#180): where you can post, posting, editing, deleting, uploads and link previews. */

/** Every community you joined, for the picker: the sidebar's query, without its cap. */
export function useJoinedCommunities() {
  const { status } = useSession();
  return useQuery({ queryKey: myCommunitiesKey, queryFn: () => api.me.communities(), enabled: status === "signed-in" });
}

/** Posting. The new post goes to the top of the feed, its community's newest posts and your profile. */
export function useSubmitPost() {
  const refreshOwnProfile = useRefreshOwnProfile();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.posts.create>[0]) => api.posts.create(input),
    onSuccess: (post) => {
      queryClient.setQueryData(postKeys.post(post.id), post);
      void queryClient.invalidateQueries({ queryKey: postKeys.feed });
      void queryClient.invalidateQueries({ queryKey: ["posts", "community", post.communityName] });
      refreshOwnProfile({ posts: true });
    },
  });
}

/** Editing your own post: the saved post replaces every cached copy (feed, lists, its page). */
export function useEditPost(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.posts.edit>[1]) => api.posts.edit(id, input),
    onSuccess: (post) => patchCachedPost(queryClient, id, () => post),
  });
}

/** Deleting your own post: it leaves every cached list and search at once, and its page's cache. */
export function useDeletePost() {
  const refreshOwnProfile = useRefreshOwnProfile();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.posts.delete(id),
    onSuccess: (_, id) => {
      queryClient.setQueriesData<InfiniteData<Page<FeedPostData>>>({ queryKey: ["posts"] }, (data) =>
        data ? { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.filter((p) => p.id !== id) })) } : data
      );
      removeSearchedPost(queryClient, id);
      queryClient.removeQueries({ queryKey: postKeys.post(id), exact: true });
      // An announcement takes its event off the community page (#411).
      void queryClient.invalidateQueries({ queryKey: ["community"] });
      refreshOwnProfile();
    },
  });
}

/**
 * Background uploads keyed by a local id, cancelled on removal or when the
 * composer closes. Progress goes to `onState(localId, state)`; the composer
 * keeps it on the photo in its draft. Like the web's `useMediaUploads`.
 */
export function usePhotoUploads(onState: (localId: string, state: UploadState) => void) {
  const controllers = useRef(new Map<string, AbortController>());
  const onStateRef = useRef(onState);
  useEffect(() => {
    onStateRef.current = onState;
  }, [onState]);

  useEffect(() => {
    const map = controllers.current;
    return () => {
      for (const c of map.values()) c.abort();
      map.clear();
    };
  }, []);

  const start = useCallback((localId: string, file: PickedFile) => {
    const controller = new AbortController();
    controllers.current.set(localId, controller);
    const report = (state: UploadState) => {
      if (!controller.signal.aborted) onStateRef.current(localId, state);
    };
    uploader
      .upload(file, "POST_IMAGE", { onState: report, signal: controller.signal })
      .then(({ mediaId, url }) => report({ status: "ready", mediaId, url }))
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbort(error)) return;
        report({ status: "failed", error: error instanceof UploadError ? error.message : "Upload failed." });
      })
      .finally(() => {
        if (controllers.current.get(localId) === controller) controllers.current.delete(localId);
      });
  }, []);

  const cancel = useCallback((localId: string) => {
    controllers.current.get(localId)?.abort();
    controllers.current.delete(localId);
  }, []);

  return { start, cancel };
}

/**
 * A link's preview, once typing pauses (#104), like the web's
 * `useLinkPreview`. `url` must be normalized; `null` means nothing to look
 * up. `onResult` gets the preview, or `null` when there is none.
 */
export function useLinkPreview(url: string | null, onResult?: (preview: LinkPreview | null) => void): LinkPreviewLookup {
  const [lookup, setLookup] = useState<{ url: string; result: LinkPreviewLookup } | null>(null);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = (result: LinkPreviewLookup) => {
      if (cancelled) return;
      setLookup({ url, result });
      if (result.status === "ready") onResultRef.current?.(result.preview);
      if (result.status === "none") onResultRef.current?.(null);
    };
    const wait = (ms: number) => new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));

    timer = setTimeout(async () => {
      settle({ status: "loading" });
      settle(
        await lookupLinkPreview(url, {
          request: (u) => api.linkPreviews.request(u),
          get: (id) => api.linkPreviews.get(id),
          wait,
          cancelled: () => cancelled,
        })
      );
    }, LINK_PREVIEW_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url]);

  if (!url) return { status: "idle" };
  return lookup?.url === url ? lookup.result : { status: "loading" };
}

"use server";

import { datedPage, type Dated } from "@/lib/dated";
import { getCommunityPostsPage, getHomeFeedPage, parseCommunityPostSort, parseHomeFeedSort } from "@/lib/services/posts";
import type { ServiceResult } from "@/lib/services/result";
import type { Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { optionalViewer } from "@/lib/viewer";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The next batch of a feed for infinite scroll on the web (#167). The
 * pages render the first batch on the server; `/api/v1` takes bearer
 * tokens only, so the web loads the rest through these.
 */

export async function loadHomeFeedAction(cursor: string, sort?: string): Promise<ServiceResult<Page<FeedPostData & Dated>>> {
  const session = await optionalViewer();
  return datedPage(() => getHomeFeedPage(session?.user.id ?? null, String(cursor), parseHomeFeedSort(sort)));
}

export async function loadCommunityPostsAction(
  communityId: string,
  sort: string,
  cursor: string,
  flairId?: string | null
): Promise<ServiceResult<Page<FeedPostData & Dated>>> {
  const session = await optionalViewer();
  const flair = typeof flairId === "string" && UUID.test(flairId) ? flairId : null;
  return datedPage(() =>
    getCommunityPostsPage(String(communityId), parseCommunityPostSort(sort), session?.user.id ?? null, String(cursor), flair)
  );
}

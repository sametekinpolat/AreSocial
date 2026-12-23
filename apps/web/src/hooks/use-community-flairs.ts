"use client";

import { useEffect, useState } from "react";
import type { CommunityFlairsResponse } from "@aresocial/shared/api";
import { getComposerFlairsAction } from "@/actions/flairs";

/**
 * The flairs a composer offers for `communityId` (#320), loaded when the
 * community changes; `initial` skips the first load when the page already
 * has them. `by: "name"` takes a community name instead (editing a post).
 * `null` while loading or without a community.
 */
export function useCommunityFlairs(communityId: string | null, initial?: CommunityFlairsResponse, by: "id" | "name" = "id") {
  const [loaded, setLoaded] = useState<{ communityId: string; choice: CommunityFlairsResponse } | null>(
    communityId && initial ? { communityId, choice: initial } : null
  );

  useEffect(() => {
    if (!communityId || loaded?.communityId === communityId) return;
    let cancelled = false;
    // eslint-disable-next-line no-restricted-syntax -- a failed request means no flairs to offer
    getComposerFlairsAction(communityId, by).then(
      (choice) => !cancelled && setLoaded({ communityId, choice }),
      () => !cancelled && setLoaded({ communityId, choice: { flairs: [], required: false } })
    );
    return () => {
      cancelled = true;
    };
  }, [communityId, by, loaded?.communityId]);

  return communityId && loaded?.communityId === communityId ? loaded.choice : null;
}

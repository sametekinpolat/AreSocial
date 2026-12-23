"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { joinCommunityAction, leaveCommunityAction } from "@/actions/communities";
import { callAction } from "@/lib/call-action";
import { toast } from "@/components/ui/toast";

/** Optimistic join / leave for one community. */
export function useMembership(community: { id: string; name: string }, initial: boolean) {
  const [isMember, setIsMember] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    const joining = !isMember;
    setIsMember(joining);
    setError(null);
    startTransition(async () => {
      const result = await callAction(() =>
        joining ? joinCommunityAction(community.id, community.name) : leaveCommunityAction(community.id, community.name)
      );
      if (result.error) {
        setIsMember(!joining);
        setError(result.error);
        toast.error(result.error);
        // The page was out of date, e.g. closed or banned since it loaded (#401).
        if (!("requestFailed" in result)) router.refresh();
      } else {
        toast.success(joining ? `Joined c/${community.name}` : `Left c/${community.name}`);
      }
    });
  }

  return { isMember, toggle, isPending, error };
}

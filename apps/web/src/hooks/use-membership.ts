"use client";

import { useState, useTransition } from "react";
import { joinCommunityAction, leaveCommunityAction } from "@/actions/communities";
import { toast } from "@/components/ui/toast";

/** Optimistic join / leave for one community. */
export function useMembership(community: { id: string; name: string }, initial: boolean) {
  const [isMember, setIsMember] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggle() {
    const joining = !isMember;
    setIsMember(joining);
    setError(null);
    startTransition(async () => {
      const result = joining
        ? await joinCommunityAction(community.id, community.name)
        : await leaveCommunityAction(community.id, community.name);
      if (result.error) {
        setIsMember(!joining);
        setError(result.error);
        toast.error(result.error);
      } else {
        toast.success(joining ? `Joined c/${community.name}` : `Left c/${community.name}`);
      }
    });
  }

  return { isMember, toggle, isPending, error };
}

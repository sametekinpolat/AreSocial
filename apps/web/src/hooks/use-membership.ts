"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { joinCommunityAction, leaveCommunityAction } from "@/actions/communities";
import { callAction } from "@/lib/call-action";
import { toast } from "@/components/ui/toast";
import { useSend } from "@/hooks/use-send";

/**
 * Optimistic join / leave for one community. When the page is sent again with
 * another value, e.g. after joining in a second tab, that one shows (#367).
 * `onChange` hears what the server stored.
 */
export function useMembership(community: { id: string; name: string }, initial: boolean, onChange?: (isMember: boolean) => void) {
  const [isMember, setIsMember] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setIsMember(initial);
  }
  const [error, setError] = useState<string | null>(null);
  const [isPending, send] = useSend();
  const router = useRouter();

  function toggle() {
    const joining = !isMember;
    setIsMember(joining);
    setError(null);
    send(async () => {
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
        onChange?.(joining);
        toast.success(joining ? `Joined c/${community.name}` : `Left c/${community.name}`);
      }
    });
  }

  return { isMember, toggle, isPending, error };
}

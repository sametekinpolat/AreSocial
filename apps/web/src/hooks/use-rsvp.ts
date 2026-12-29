"use client";

import type { PostEventInfo } from "@aresocial/shared/posts";
import { rsvpEventAction } from "@/actions/events";
import { toast } from "@/components/ui/toast";
import { useOptimisticChange } from "@/hooks/use-optimistic-change";
import type { Dated } from "@/lib/dated";

/**
 * Your RSVP to an event, the same in the events panel and on every copy of
 * its post (#482). Sets whether you're going, never toggles on the server (#370).
 */
export function useRsvp(event: Pick<PostEventInfo, "id" | "participantCount" | "isParticipating"> & Dated, communityName: string) {
  const { value, set, isPending } = useOptimisticChange(
    "rsvp",
    event.id,
    { going: event.isParticipating, participantCount: event.participantCount },
    event.asOf
  );

  function toggle() {
    const going = !value.going;
    set(
      { going, participantCount: Math.max(0, value.participantCount + (going ? 1 : -1)) },
      () => rsvpEventAction(event.id, communityName, going),
      () => toast.success(going ? "You're going! 🎉" : "You're no longer going")
    );
  }

  return { ...value, toggle, isPending };
}

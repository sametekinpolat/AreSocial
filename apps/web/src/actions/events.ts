"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { withWebOrigin } from "@/lib/web-origin";
import { limitAction } from "@/lib/action-limits";
import { postPath } from "@/lib/utils";
import { RsvpBodySchema } from "@aresocial/shared/validations/api";
import type { RsvpResponse } from "@aresocial/shared/api";
import { APP_UPDATED_MESSAGE } from "@aresocial/shared/request-errors";
import { createEvent, setRsvp } from "@/lib/services/events";
import { toActionState, type ActionState } from "@/lib/services/result";

type EventActionResult = ActionState & { eventId?: string };

export async function createEventAction(formData: FormData): Promise<EventActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please log in to create events." };
  const limited = await limitAction("event", session.user.id);
  if (limited) return toActionState(limited);

  const result = await withWebOrigin(() => createEvent(session.user.id, {
    communityId: formData.get("communityId"),
    communityName: formData.get("communityName"),
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
  }));
  if (!result.ok) return { error: result.error };

  revalidatePath(`/communities/${result.data.communityName}`);
  return { success: result.message, eventId: result.data.eventId };
}

/** Sets whether you're going; sending the same value twice changes nothing (#370). */
export async function rsvpEventAction(
  eventId: string,
  communityName: string,
  going: boolean
): Promise<{ error: string } | RsvpResponse> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please log in to RSVP." };
  // A tab from before #370 doesn't send `going`.
  if (!RsvpBodySchema.safeParse({ going }).success) return { error: APP_UPDATED_MESSAGE };
  const limited = await limitAction("rsvp", session.user.id);
  if (limited) return { error: limited.error };

  const result = await setRsvp(session.user.id, eventId, going);
  if (!result.ok) return { error: result.error };
  const { post, participantCount } = result.data;
  revalidatePath(`/communities/${communityName}`);
  if (post) revalidatePath(postPath(communityName, post.id, post.title));
  return { going: result.data.going, participantCount };
}

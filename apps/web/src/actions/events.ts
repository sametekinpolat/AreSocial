"use server";

import { revalidatePath } from "next/cache";
import { withWebOrigin } from "@/lib/web-origin";
import { limitAction } from "@/lib/action-limits";
import { postPath } from "@/lib/utils";
import { RsvpBodySchema } from "@aresocial/shared/validations/api";
import type { RsvpResponse } from "@aresocial/shared/api";
import type { Answer } from "@/hooks/use-optimistic-change";
import { EVENT_ALREADY_CREATED_MESSAGE } from "@aresocial/shared/client-key";
import { APP_UPDATED_MESSAGE } from "@aresocial/shared/request-errors";
import { createEvent, setRsvp } from "@/lib/services/events";
import { toActionState, type ActionState } from "@/lib/services/result";
import { requireViewer } from "@/lib/viewer";

/** `postId`: the announcement. `savedPostId`: an earlier try had already created the event, without the latest changes (#369). */
type EventActionResult = ActionState & { eventId?: string; postId?: string; savedPostId?: string };

export async function createEventAction(formData: FormData): Promise<EventActionResult> {
  const session = await requireViewer("Please log in to create events.");
  if (session.refused) return session.refused;
  const limited = await limitAction("event", session.user.id);
  if (limited) return toActionState(limited);

  const result = await withWebOrigin(() => createEvent(session.user.id, {
    communityId: formData.get("communityId"),
    communityName: formData.get("communityName"),
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
    clientKey: formData.get("clientKey") || undefined,
  }));
  if (!result.ok) return { error: result.error };

  revalidatePath(`/communities/${result.data.communityName}`);
  if (result.data.draftChanged) {
    return { error: EVENT_ALREADY_CREATED_MESSAGE, eventId: result.data.eventId, savedPostId: result.data.postId };
  }
  return { success: result.message, eventId: result.data.eventId, postId: result.data.postId };
}

/** Sets whether you're going; sending the same value twice changes nothing (#370). */
export async function rsvpEventAction(
  eventId: string,
  communityName: string,
  going: boolean
): Promise<Answer<RsvpResponse>> {
  const session = await requireViewer("Please log in to RSVP.");
  if (session.refused) return session.refused;
  // A tab from before #370 doesn't send `going`.
  if (!RsvpBodySchema.safeParse({ going }).success) return { error: APP_UPDATED_MESSAGE };
  const limited = await limitAction("rsvp", session.user.id);
  if (limited) return { error: limited.error };

  const result = await setRsvp(session.user.id, eventId, going);
  if (!result.ok) {
    // It ended or is gone: the page still listed it (#482).
    if (result.code === "CONFLICT" || result.code === "NOT_FOUND") revalidatePath(`/communities/${communityName}`);
    return { error: result.error };
  }
  const { post, participantCount } = result.data;
  revalidatePath(`/communities/${communityName}`);
  if (post) revalidatePath(postPath(communityName, post.id, post.title));
  return { value: { going: result.data.going, participantCount }, at: Date.now() };
}

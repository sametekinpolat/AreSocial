"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { limitAction } from "@/lib/action-limits";
import { postPath } from "@/lib/utils";
import { createEvent, toggleRsvp } from "@/lib/services/events";
import { toActionState, type ActionState } from "@/lib/services/result";

type EventActionResult = ActionState & { eventId?: string };

export async function createEventAction(formData: FormData): Promise<EventActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please log in to create events." };
  const limited = await limitAction("event", session.user.id);
  if (limited) return toActionState(limited);

  const result = await createEvent(session.user.id, {
    communityId: formData.get("communityId"),
    communityName: formData.get("communityName"),
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
  });
  if (!result.ok) return { error: result.error };

  revalidatePath(`/communities/${result.data.communityName}`);
  return { success: result.message, eventId: result.data.eventId };
}

export async function rsvpEventAction(eventId: string, communityName: string): Promise<EventActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please log in to RSVP." };
  const limited = await limitAction("rsvp", session.user.id);
  if (limited) return toActionState(limited);

  const result = await toggleRsvp(session.user.id, eventId);
  if (result.ok) {
    revalidatePath(`/communities/${communityName}`);
    const { post } = result.data;
    if (post) revalidatePath(postPath(communityName, post.id, post.title));
  }
  return toActionState(result);
}

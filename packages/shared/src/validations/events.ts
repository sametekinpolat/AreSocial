import { z } from "zod";
import { ClientKeySchema } from "../client-key";
import { multilineText } from "./text";

/** Shared with the event forms so UI hints never drift from validation. */
export const EVENT_LIMITS = { titleMin: 3, titleMax: 120, descriptionMax: 1000 } as const;

/** After scheduling, on web and in the app. */
export const EVENT_SCHEDULED_MESSAGE = "Event scheduled and announced.";

/** Where an event's announcement is deleted or removed: the event goes with it (#411). */
export const EVENT_TAKEN_DOWN_HINT = "Its event is taken down too.";

/** Under "Delete post?". */
export const deletePostHint = (isEvent: boolean) => `${isEvent ? `${EVENT_TAKEN_DOWN_HINT} ` : ""}This can't be undone.`;

/** The fields without the checks on the times, which a repeat of a saved event may no longer pass (#369). */
export const EventFieldsSchema = z.object({
  communityId: z.string().uuid("Invalid community."),
  communityName: z.string().trim().min(1),
  title: z
    .string()
    .trim()
    .min(EVENT_LIMITS.titleMin, `Title must be at least ${EVENT_LIMITS.titleMin} characters.`)
    .max(EVENT_LIMITS.titleMax, "Title is too long."),
  description: multilineText(EVENT_LIMITS.descriptionMax, "Description is too long.").optional(),
  startTime: z.string().min(1, "Start time is required."),
  endTime: z.string().min(1, "End time is required."),
  clientKey: ClientKeySchema,
});

export const CreateEventSchema = EventFieldsSchema.superRefine((data, ctx) => {
  const now = new Date();
  const start = new Date(data.startTime);
  const end = new Date(data.endTime);

  if (isNaN(start.getTime())) {
    ctx.addIssue({ code: "custom", message: "Invalid start time.", path: ["startTime"] });
    return;
  }
  if (isNaN(end.getTime())) {
    ctx.addIssue({ code: "custom", message: "Invalid end time.", path: ["endTime"] });
    return;
  }
  if (start <= now) {
    ctx.addIssue({
      code: "custom",
      message: "Start time must be in the future.",
      path: ["startTime"],
    });
  }
  if (end <= start) {
    ctx.addIssue({
      code: "custom",
      message: "End time must be after start time.",
      path: ["endTime"],
    });
  }
});

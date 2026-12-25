import { z } from "zod";
import { multilineText } from "./text";

/** Shared with the event forms so UI hints never drift from validation. */
export const EVENT_LIMITS = { titleMin: 3, titleMax: 120, descriptionMax: 1000 } as const;

export const CreateEventSchema = z
  .object({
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
  })
  .superRefine((data, ctx) => {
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

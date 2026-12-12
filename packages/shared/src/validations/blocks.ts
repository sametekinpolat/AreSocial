import { z } from "zod";

export const BLOCK_LIMITS = {
  /** Most blocked users listed in settings at once. */
  listMax: 500,
} as const;

export const BlockTargetSchema = z.object({
  userId: z.string().uuid("That user doesn't exist."),
});

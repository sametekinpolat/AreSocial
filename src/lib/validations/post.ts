import { z } from "zod";

/** Shared with composers and edit forms so UI limits never drift from validation. */
export const POST_LIMITS = {
  titleMin: 3,
  titleMax: 120,
  bodyMax: 2000,
} as const;

export const COMMENT_LIMITS = {
  bodyMax: 10000,
  reportReasonMax: 500,
} as const;

export const CreatePostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(POST_LIMITS.titleMin, `Title must be at least ${POST_LIMITS.titleMin} characters.`)
    .max(POST_LIMITS.titleMax, "Title is too long."),
  body: z
    .string()
    .trim()
    .max(POST_LIMITS.bodyMax, "Post content is too long.")
    .optional()
    .transform((value) => value || ""),
  communityId: z.string().optional(),
});

export const CommentBodySchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(COMMENT_LIMITS.bodyMax, "Comment is too long."),
});

import { z } from "zod";
import { isHexColor } from "../design/community";

/**
 * Post flairs (#320): a community's labels for posts ("Question", "Event").
 * Shared by the server, the web and the app so forms and validation agree.
 */
export const FLAIR_LIMITS = {
  nameMax: 30,
  /** Flairs a community can have, retired ones included. */
  perCommunityMax: 20,
} as const;

/** A flair as posts, the composer and the feed filter show it. */
export type FlairOption = { id: string; name: string; colorHex: string | null };

/** A flair as its community's settings show it. */
export type ManagedFlair = FlairOption & { active: boolean; displayOrder: number; postCount: number };

const name = z
  .string({ error: "Give the flair a name." })
  .trim()
  .min(1, "Give the flair a name.")
  .max(FLAIR_LIMITS.nameMax, `Keep the name under ${FLAIR_LIMITS.nameMax + 1} characters.`);

/** `#RRGGBB`, or null for the community's own colour. An empty string counts as null. */
const colorHex = z
  .string()
  .trim()
  .nullish()
  .transform((value) => value || null)
  .refine((value) => value === null || isHexColor(value), "Use a colour like #47A0FF.")
  .transform((value) => value?.toUpperCase() ?? null);

/** Body of `POST /api/v1/communities/{name}/flairs`. */
export const CreateFlairBodySchema = z.object({ name, colorHex });

/** Body of `PATCH /api/v1/communities/{name}/flairs/{id}`: any of name, colour, active. */
export const UpdateFlairBodySchema = z
  .object({ name: name.optional(), colorHex: colorHex.optional(), active: z.boolean().optional() })
  .refine((body) => body.name !== undefined || body.colorHex !== undefined || body.active !== undefined, "Nothing to change.");

/** Body of `PUT /api/v1/communities/{name}/flairs/order`: every flair id, first flair first. */
export const FlairOrderBodySchema = z.object({
  ids: z.array(z.uuid({ error: "That flair doesn't exist." }), { error: "Send the flair ids in order." }).max(FLAIR_LIMITS.perCommunityMax),
});

/** Body of `PUT /api/v1/communities/{name}/flairs/required`. */
export const FlairRequiredBodySchema = z.object({ required: z.boolean({ error: "Send required: true or false." }) });

/**
 * A post's flair as sent with a post: a flair id, or null / "" for none.
 * Left out (`undefined`) on edit, the flair stays as it was.
 */
export const PostFlairFieldSchema = z
  .union([z.uuid({ error: "That flair doesn't exist." }), z.literal(""), z.null()])
  .optional()
  .transform((value) => (value === "" ? null : value));

export const FLAIR_REQUIRED_MESSAGE = "Pick a flair for your post.";

/** What a composer says before posting: null when the flair choice is fine (the server checks again). */
export function flairProblem(choice: { flairs: FlairOption[]; required: boolean } | null, flairId: string | null): string | null {
  if (!choice?.required || choice.flairs.length === 0) return null;
  return flairId && choice.flairs.some((f) => f.id === flairId) ? null : FLAIR_REQUIRED_MESSAGE;
}

/** Body of `PUT /api/v1/communities/{name}/moderation/posts/{id}/flair`. */
export const SetPostFlairBodySchema = z.object({
  flairId: z.union([z.uuid({ error: "That flair doesn't exist." }), z.null()], { error: "Send a flair id or null." }),
});

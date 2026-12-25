import { z } from "zod";
import { reason } from "./evidence";
import { multilineText } from "./text";

/** Shared with the create form so UI hints never drift from validation. */
export const COMMUNITY_LIMITS = {
  nameMin: 3,
  nameMax: 21,
  namePattern: /^[a-zA-Z0-9_]+$/,
  descriptionMax: 500,
} as const;

/** Shared with the rule forms. `orderMax`: the most rules one new order can list. */
export const RULE_LIMITS = { titleMax: 100, descriptionMax: 500, orderMax: 100 } as const;

/** A global moderator bringing a deleted community back (#399). */
export const RestoreCommunitySchema = z.object({ communityId: z.uuid(), reason: reason("restoring the community") });

export const CreateCommunitySchema = z.object({
  name: z
    .string()
    .trim()
    .min(COMMUNITY_LIMITS.nameMin, `Community name must be at least ${COMMUNITY_LIMITS.nameMin} characters.`)
    .max(COMMUNITY_LIMITS.nameMax, `Community name must be ${COMMUNITY_LIMITS.nameMax} characters or fewer.`)
    .regex(COMMUNITY_LIMITS.namePattern, "Only letters, numbers, and underscores are allowed."),
  description: multilineText(COMMUNITY_LIMITS.descriptionMax, "Description is too long.").optional(),
  isNsfw: z
    .preprocess((val) => val === "on" || val === true, z.boolean())
    .default(false),
});

export const RuleTitleSchema = z
  .string({ error: "Rule title is required." })
  .trim()
  .min(1, "Rule title is required.")
  .max(RULE_LIMITS.titleMax, "Title is too long.");
export const RuleDescriptionSchema = multilineText(RULE_LIMITS.descriptionMax, "Description is too long.");

export const AddRuleSchema = z.object({
  communityId: z.string().uuid("Invalid community."),
  communityName: z.string().trim().min(1),
  title: RuleTitleSchema,
  description: RuleDescriptionSchema.optional(),
});

export const InviteUserSchema = z.object({
  communityId: z.string().uuid("Invalid community."),
  communityName: z.string().trim().min(1),
  inviteeUsername: z.string().trim().min(1, "Username is required."),
});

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

/** Letters that don't come apart into a plain letter and an accent. */
const PLAIN_LETTERS: Record<string, string> = { ı: "i", ø: "o", Ø: "O", ł: "l", Ł: "L", đ: "d", Đ: "D", ß: "ss", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE" };

/** Turns free text ("Fotoğraf Kulübü!") into a valid name ("Fotograf_Kulubu"). */
export function toCommunityName(text: string): string {
  return text
    .replace(/[ıøØłŁđĐßæÆœŒ]/g, (letter) => PLAIN_LETTERS[letter]!)
    .normalize("NFD")
    .replace(/[^\w\s]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, COMMUNITY_LIMITS.nameMax);
}

/** What's wrong with a name as typed, or `null`; the create forms show it. */
export function nameProblem(name: string): string | null {
  if (!name) return null;
  if (!COMMUNITY_LIMITS.namePattern.test(name)) return "Only letters, numbers and underscores.";
  if (name.length < COMMUNITY_LIMITS.nameMin) return `At least ${COMMUNITY_LIMITS.nameMin} characters.`;
  return null;
}

/** The name to offer for a search (#421); `null` if it has too few usable letters. */
export function offeredCommunityName(text: string): string | null {
  const name = toCommunityName(text);
  return /[a-zA-Z0-9]/.test(name) && !nameProblem(name) ? name : null;
}

/**
 * Shared with the rule forms. `perCommunityMax`: the most rules a community
 * can have. `orderMax`: the most one new order can list; higher, because
 * communities from before the limit keep the rules they have (#381).
 */
export const RULE_LIMITS = { titleMax: 100, descriptionMax: 500, perCommunityMax: 20, orderMax: 100 } as const;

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

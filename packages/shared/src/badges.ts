import { z } from "zod";

/**
 * User badges (#138): display only, never permissions. Shared by the web
 * and mobile apps. Safe to import anywhere.
 *
 * - `UNIVERSITY_STAFF`: academic and administrative titles, one per user.
 *   The only badge shown next to a name.
 * - `PLATFORM_TEAM`: AreSocial roles, shown on the profile only.
 * - The global moderator badge is derived from the role, never stored.
 */

export const BADGE_CATEGORIES = ["UNIVERSITY_STAFF", "PLATFORM_TEAM"] as const;
export type BadgeCategory = (typeof BADGE_CATEGORIES)[number];

export const BADGE_CATEGORY_LABELS: Record<BadgeCategory, string> = {
  UNIVERSITY_STAFF: "University staff",
  PLATFORM_TEAM: "AreSocial team",
};

/** Icons a badge can use. Each app maps them to its own icon component. */
export const BADGE_ICONS = [
  "graduation-cap",
  "book-open",
  "flask",
  "briefcase",
  "landmark",
  "sparkles",
  "star",
  "heart",
  "wrench",
  "palette",
  "shield",
] as const;
export type BadgeIcon = (typeof BADGE_ICONS)[number];

/** Colours a badge can use: palette tones, so light and dark themes just work. */
export const BADGE_COLORS = ["neutral", "tint", "event", "success", "warning", "danger"] as const;
export type BadgeColor = (typeof BADGE_COLORS)[number];

export const BADGE_LIMITS = {
  nameMax: 40,
  descriptionMax: 160,
  revokeReasonMax: 500,
  sortOrderMax: 10_000,
  /** How long a staff confirmation link works. */
  staffVerifyTtlMs: 24 * 60 * 60 * 1000,
  staffEmailMax: 254,
} as const;

/** A badge as people see it, next to a name or on a profile. */
export type BadgeDisplay = {
  /** `null` for the derived global moderator badge. */
  id: string | null;
  name: string;
  description: string;
  icon: BadgeIcon;
  color: BadgeColor;
  category: BadgeCategory | "GLOBAL_MODERATOR";
};

/** The derived badge for global moderators. Shown on profiles only. */
export const GLOBAL_MODERATOR_BADGE: BadgeDisplay = {
  id: null,
  name: "Global moderator",
  description: "Moderates AreSocial as a whole.",
  icon: "shield",
  color: "danger",
  category: "GLOBAL_MODERATOR",
};

const CATEGORY_ORDER = { UNIVERSITY_STAFF: 0, GLOBAL_MODERATOR: 1, PLATFORM_TEAM: 2 } as const;

/**
 * The badges a profile shows, in category order (staff title, global
 * moderator, team roles) and then by each badge's sort order.
 */
export function profileBadges<T extends Pick<BadgeDisplay, "category"> & { sortOrder?: number }>(badges: T[]): T[] {
  return [...badges].sort(
    (a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category] || (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  );
}

/** The one badge shown next to a name: the staff title, or nothing. */
export function inlineBadge<T extends Pick<BadgeDisplay, "category">>(badges: T[]): T | null {
  return badges.find((b) => b.category === "UNIVERSITY_STAFF") ?? null;
}

const asIcon = (value: string): BadgeIcon => ((BADGE_ICONS as readonly string[]).includes(value) ? (value as BadgeIcon) : "star");
const asColor = (value: string): BadgeColor =>
  (BADGE_COLORS as readonly string[]).includes(value) ? (value as BadgeColor) : "neutral";

/** A stored badge row as people see it; unknown icons or colours fall back safely. */
export function toBadgeDisplay(row: {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: BadgeCategory;
}): BadgeDisplay {
  return { ...row, icon: asIcon(row.icon), color: asColor(row.color) };
}

// ─── Validation ──────────────────────────────────────────────────────────────

const name = z.string().trim().min(2, "Give the badge a name.").max(BADGE_LIMITS.nameMax, `Keep the name under ${BADGE_LIMITS.nameMax} characters.`);
const description = z
  .string()
  .trim()
  .min(1, "Describe what the badge means.")
  .max(BADGE_LIMITS.descriptionMax, `Keep the description under ${BADGE_LIMITS.descriptionMax} characters.`);
const sortOrder = z.coerce.number().int().min(0).max(BADGE_LIMITS.sortOrderMax);

export const CreateBadgeSchema = z.object({
  name,
  description,
  icon: z.enum(BADGE_ICONS, { message: "Pick an icon." }),
  color: z.enum(BADGE_COLORS, { message: "Pick a colour." }),
  category: z.enum(BADGE_CATEGORIES, { message: "Pick a category." }),
  sortOrder: sortOrder.default(0),
});
export type CreateBadgeInput = z.input<typeof CreateBadgeSchema>;

/** The category can't change after creation. */
export const UpdateBadgeSchema = CreateBadgeSchema.omit({ category: true }).extend({ badgeId: z.uuid() });
export type UpdateBadgeInput = z.input<typeof UpdateBadgeSchema>;

export const AssignBadgeSchema = z.object({ badgeId: z.uuid(), userId: z.uuid() });

export const RevokeBadgeSchema = z.object({
  badgeId: z.uuid(),
  userId: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(1, "Say why the badge is being removed.")
    .max(BADGE_LIMITS.revokeReasonMax, `Keep the reason under ${BADGE_LIMITS.revokeReasonMax} characters.`),
});

export const StaffVerificationSchema = z.object({
  badgeId: z.uuid({ message: "Pick your title." }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(BADGE_LIMITS.staffEmailMax)
    .pipe(z.email({ message: "Enter your university staff email." })),
});

// ─── Staff email domains ─────────────────────────────────────────────────────

/** Parses UNIVERSITY_STAFF_EMAIL_DOMAINS: comma-separated, lower-cased, no blanks. */
export function parseStaffDomains(raw: string | undefined | null): string[] {
  return (raw ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

/**
 * Whether an address is on a staff domain. Exact match only:
 * `x@sub.uni.edu` is not on `uni.edu`. Case doesn't matter.
 */
export function isStaffEmail(email: string, domains: readonly string[]): boolean {
  const at = email.lastIndexOf("@");
  if (at < 1) return false;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain.length > 0 && domains.includes(domain);
}

/** A domain name, as UNIVERSITY_STAFF_EMAIL_DOMAINS must list them: `uni.edu.tr`. */
export function isValidDomain(domain: string): boolean {
  return /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain);
}

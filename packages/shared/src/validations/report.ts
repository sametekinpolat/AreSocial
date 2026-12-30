import { z } from "zod";
import { COMMUNITY_RULE, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, type ReportCategoryKey } from "../reports/categories";

/** Shared with the report form so UI limits never drift from validation. */
export const REPORT_LIMITS = {
  noteMax: 500,
  /** Reports of one status in a page of a moderation queue (#410). */
  queuePageSize: 30,
  /** Posts or comments in a page of the mod tools, removed ones (#454) and all (#463). */
  contentPageSize: 30,
  /** In the panel's own list, for apps without pages: the pending reports to handle first, then the newest handled ones. */
  queuePendingMax: 100,
  queueHandledMax: 30,
} as const;

/**
 * Why something is reported: a site-wide category (with the answer to its
 * follow-up question, if it has one), or one of the community's own rules.
 * `note` is optional free text either way.
 */
export const ReportInputSchema = z
  .object({
    category: z.enum([COMMUNITY_RULE, ...REPORT_CATEGORY_KEYS], { message: "Pick what's wrong." }),
    ruleId: z.string().uuid("That rule doesn't exist.").nullish(),
    detail: z.string().nullish(),
    note: z
      .string()
      .trim()
      .max(REPORT_LIMITS.noteMax, `Keep it under ${REPORT_LIMITS.noteMax} characters.`)
      .nullish(),
  })
  .superRefine((d, ctx) => {
    if (d.category === COMMUNITY_RULE) {
      if (!d.ruleId) ctx.addIssue({ code: "custom", path: ["ruleId"], message: "Pick the rule it breaks." });
      return;
    }
    if (d.ruleId) ctx.addIssue({ code: "custom", path: ["ruleId"], message: "A rule only goes with community reports." });
    const followUp = (REPORT_CATEGORIES[d.category] as { followUp?: { options: readonly { value: string }[] } })
      .followUp;
    if (followUp && !followUp.options.some((o) => o.value === d.detail)) {
      ctx.addIssue({ code: "custom", path: ["detail"], message: "Answer the question about this report." });
    }
    if (!followUp && d.detail) ctx.addIssue({ code: "custom", path: ["detail"], message: "Unexpected answer." });
    if ((REPORT_CATEGORIES[d.category] as { requiresNote?: boolean }).requiresNote && !d.note) {
      ctx.addIssue({ code: "custom", path: ["note"], message: "Tell us what's wrong." });
    }
  });

export type ReportInput = {
  category: typeof COMMUNITY_RULE | ReportCategoryKey;
  ruleId?: string | null;
  detail?: string | null;
  note?: string | null;
};

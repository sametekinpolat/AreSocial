import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { ReportCategory } from "@/generated/prisma/enums";
import {
  describeDetail,
  isUrgentReportCategory,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_KEYS,
} from "@aresocial/shared/reports/categories";
import { REPORT_LIMITS, ReportInputSchema } from "@aresocial/shared/validations/report";

const UUID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

function firstIssue(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) return null;
  const issue = result.error.issues[0];
  return `${issue.path.join(".")}: ${issue.message}`;
}

describe("report categories", () => {
  it("match the ReportCategory enum in the database", () => {
    expect([...REPORT_CATEGORY_KEYS].sort()).toEqual(Object.values(ReportCategory).sort());
  });

  it("give every follow-up at least two distinct answers", () => {
    for (const key of REPORT_CATEGORY_KEYS) {
      const followUp = (REPORT_CATEGORIES[key] as { followUp?: { options: readonly { value: string }[] } }).followUp;
      if (!followUp) continue;
      const values = followUp.options.map((o) => o.value);
      expect(values.length).toBeGreaterThanOrEqual(2);
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it("list Other last", () => {
    expect(REPORT_CATEGORY_KEYS.at(-1)).toBe("OTHER");
  });

  it("describe stored answers", () => {
    expect(describeDetail("HARASSMENT", "ME")).toBe("Who is being harassed? Me");
    expect(describeDetail("HARASSMENT", "UNKNOWN")).toBeNull();
    expect(describeDetail("HATE", null)).toBeNull();
  });

  // #145: academic reasons are site-wide (they reach the global moderators,
  // which every category but a community rule does), and only academic
  // misconduct alerts moderators at once.
  it("route the academic reasons", () => {
    expect(REPORT_CATEGORY_KEYS).toEqual(expect.arrayContaining(["ACADEMIC_MISCONDUCT", "SELLING_ACADEMIC_WORK", "COPYRIGHT"]));
    expect(isUrgentReportCategory("ACADEMIC_MISCONDUCT")).toBe(true);
    expect(isUrgentReportCategory("SELLING_ACADEMIC_WORK")).toBe(false);
    expect(isUrgentReportCategory("COPYRIGHT")).toBe(false);
    expect(describeDetail("ACADEMIC_MISCONDUCT", "LEAKED_EXAM")).toBe("What kind? Leaked exam");
    expect(describeDetail("COPYRIGHT", "ME")).toBe("Whose work is it? Mine");
  });
});

describe("ReportInputSchema", () => {
  it("accepts a community rule, or a category with its follow-up answer", () => {
    expect(firstIssue(ReportInputSchema, { category: "COMMUNITY_RULE", ruleId: UUID })).toBeNull();
    expect(firstIssue(ReportInputSchema, { category: "HATE", note: "slurs" })).toBeNull();
    expect(firstIssue(ReportInputSchema, { category: "HARASSMENT", detail: "SOMEONE_ELSE" })).toBeNull();
    expect(firstIssue(ReportInputSchema, { category: "IMPERSONATION", detail: "ORGANIZATION" })).toBeNull();
    expect(firstIssue(ReportInputSchema, { category: "OTHER", note: "Selling exam answers" })).toBeNull();
    expect(firstIssue(ReportInputSchema, { category: "ACADEMIC_MISCONDUCT", detail: "WORK_TO_COPY" })).toBeNull();
    expect(firstIssue(ReportInputSchema, { category: "SELLING_ACADEMIC_WORK" })).toBeNull();
    expect(firstIssue(ReportInputSchema, { category: "COPYRIGHT", detail: "SOMEONE_ELSE" })).toBeNull();
  });

  it("refuses missing rules, missing or unknown answers, and mixed-up fields", () => {
    expect(firstIssue(ReportInputSchema, {})).toMatch(/^category:/);
    expect(firstIssue(ReportInputSchema, { category: "NOT_A_CATEGORY" })).toMatch(/^category:/);
    expect(firstIssue(ReportInputSchema, { category: "COMMUNITY_RULE" })).toMatch(/^ruleId:/);
    expect(firstIssue(ReportInputSchema, { category: "HATE", ruleId: UUID })).toMatch(/^ruleId:/);
    expect(firstIssue(ReportInputSchema, { category: "HARASSMENT" })).toMatch(/^detail:/);
    expect(firstIssue(ReportInputSchema, { category: "HARASSMENT", detail: "ORGANIZATION" })).toMatch(/^detail:/);
    expect(firstIssue(ReportInputSchema, { category: "SPAM", detail: "ME" })).toMatch(/^detail:/);
    expect(firstIssue(ReportInputSchema, { category: "ACADEMIC_MISCONDUCT" })).toMatch(/^detail:/);
    expect(firstIssue(ReportInputSchema, { category: "COPYRIGHT", detail: "LEAKED_EXAM" })).toMatch(/^detail:/);
    expect(firstIssue(ReportInputSchema, { category: "OTHER" })).toMatch(/^note:/);
    expect(firstIssue(ReportInputSchema, { category: "OTHER", note: "   " })).toMatch(/^note:/);
    expect(firstIssue(ReportInputSchema, { category: "SPAM", note: "a".repeat(REPORT_LIMITS.noteMax + 1) })).toMatch(
      /^note:/
    );
  });
});

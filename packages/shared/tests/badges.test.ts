import { describe, expect, it } from "vitest";
import {
  CreateBadgeSchema,
  GLOBAL_MODERATOR_BADGE,
  UpdateBadgeSchema,
  inlineBadge,
  isStaffEmail,
  parseStaffDomains,
  profileBadges,
  toBadgeDisplay,
  type BadgeDisplay,
} from "../src/badges";

const badge = (category: BadgeDisplay["category"], name: string, sortOrder = 0) => ({
  id: name,
  name,
  description: "",
  icon: "star" as const,
  color: "tint" as const,
  category,
  sortOrder,
});

describe("staff email domains (#138)", () => {
  const domains = parseStaffDomains(" Uni.edu.tr, @staff.example.org ,, ");

  it("parses the config list: trimmed, lower-cased, no @ or blanks", () => {
    expect(domains).toEqual(["uni.edu.tr", "staff.example.org"]);
    expect(parseStaffDomains(undefined)).toEqual([]);
  });

  it("matches the exact domain whatever the case", () => {
    expect(isStaffEmail("ada@uni.edu.tr", domains)).toBe(true);
    expect(isStaffEmail("Ada@UNI.EDU.TR", domains)).toBe(true);
    expect(isStaffEmail("x@staff.example.org", domains)).toBe(true);
  });

  it("never matches a subdomain, a parent domain, a lookalike or a student domain", () => {
    expect(isStaffEmail("x@sub.uni.edu.tr", domains)).toBe(false);
    expect(isStaffEmail("x@edu.tr", domains)).toBe(false);
    expect(isStaffEmail("x@uni.edu.tr.evil.com", domains)).toBe(false);
    expect(isStaffEmail("x@student.uni.edu.tr", domains)).toBe(false);
    expect(isStaffEmail("uni.edu.tr", domains)).toBe(false);
    expect(isStaffEmail("@uni.edu.tr", domains)).toBe(false);
  });
});

describe("which badges show where (#138)", () => {
  const staff = badge("UNIVERSITY_STAFF", "Lecturer");
  const team = badge("PLATFORM_TEAM", "AreSocial Team");
  const designer = badge("PLATFORM_TEAM", "Design", -1);

  it("shows only the staff title next to a name", () => {
    expect(inlineBadge([team, { ...GLOBAL_MODERATOR_BADGE }, staff])).toBe(staff);
    expect(inlineBadge([team, { ...GLOBAL_MODERATOR_BADGE }])).toBeNull();
  });

  it("orders a profile's badges: staff title, global moderator, then team roles by sort order", () => {
    const mod = { ...GLOBAL_MODERATOR_BADGE, sortOrder: 0 };
    expect(profileBadges([team, mod, designer, staff]).map((b) => b.name)).toEqual([
      "Lecturer",
      "Global moderator",
      "Design",
      "AreSocial Team",
    ]);
  });

  it("falls back safely for an unknown stored icon or colour", () => {
    const shown = toBadgeDisplay({ id: "b", name: "Old", description: "", icon: "rocket", color: "#ff0000", category: "PLATFORM_TEAM" });
    expect(shown).toMatchObject({ icon: "star", color: "neutral" });
  });
});

describe("badge validation (#138)", () => {
  it("accepts a badge from the kit's icons and palette only", () => {
    const ok = CreateBadgeSchema.safeParse({ name: "Dean", description: "Faculty dean.", icon: "landmark", color: "tint", category: "UNIVERSITY_STAFF" });
    expect(ok.success).toBe(true);
    expect(CreateBadgeSchema.safeParse({ name: "Dean", description: "x", icon: "landmark", color: "#123456", category: "UNIVERSITY_STAFF" }).success).toBe(false);
    expect(CreateBadgeSchema.safeParse({ name: "Dean", description: "x", icon: "rocket", color: "tint", category: "UNIVERSITY_STAFF" }).success).toBe(false);
  });

  it("can't change the category in an edit", () => {
    const parsed = UpdateBadgeSchema.parse({
      badgeId: "00000000-0000-4000-8000-000000000000",
      name: "Dean",
      description: "Faculty dean.",
      icon: "landmark",
      color: "tint",
      category: "PLATFORM_TEAM",
    });
    expect(parsed).not.toHaveProperty("category");
  });
});

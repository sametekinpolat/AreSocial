import { describe, expect, it } from "vitest";
import { checkMigrations } from "../../../../scripts/check-migrations.mjs";

const NOW = Date.UTC(2026, 11, 25, 12);
const BASE = { "20270116090000_reports": "a", "20270117090000_closure": "b" };
const check = (current: Record<string, string>, options = {}, base: Record<string, string> = BASE) =>
  checkMigrations(base, current, { now: NOW, exceptions: {}, ...options });

describe("migration order (#451)", () => {
  it("passes without a new migration", () => {
    expect(check(BASE)).toEqual([]);
  });

  it("passes with a new migration up to 24 hours after the newest one", () => {
    expect(check({ ...BASE, "20270117090500_spoilers": "c" })).toEqual([]);
    expect(check({ ...BASE, "20270118090000_spoilers": "c" })).toEqual([]);
  });

  it("passes with several, each within 24 hours of the one before, as in a release", () => {
    expect(check({ ...BASE, "20270118090000_one": "c", "20270119090000_two": "d", "20270120090000_three": "e" })).toEqual([]);
  });

  it("accepts Prisma's own name once the newest date has passed", () => {
    const now = Date.UTC(2027, 2, 1, 12);
    expect(check({ ...BASE, "20270301115900_later": "c" }, { now })).toEqual([]);
  });

  it("refuses an earlier date and suggests a name that works", () => {
    const problems = check({ ...BASE, "20261225120000_spoilers": "c" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("20261225120000_spoilers must have a later date");
    expect(problems[0]).toContain("newest merged migration is 20270117090000_closure");
    expect(problems[0]).toContain("Rename the folder to 20270117090500_spoilers");
    expect(check({ ...BASE, "20270117090500_spoilers": "c" })).toEqual([]);
  });

  it("suggests the current time when that is later", () => {
    const now = Date.UTC(2027, 2, 1, 12);
    expect(check({ ...BASE, "20270101090000_old": "c" }, { now })[0]).toContain("20270301120000_old");
  });

  it("refuses the same date as a merged migration or another new one", () => {
    expect(check({ ...BASE, "20270117090000_spoilers": "c" })).toHaveLength(1);
    const problems = check({ ...BASE, "20270117100000_one": "c", "20270117100000_two": "d" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("20270117100500_two");
  });

  it("gives each wrong migration its own suggestion, after the correct ones", () => {
    const problems = check({ ...BASE, "20261225120000_one": "c", "20261225120100_two": "d", "20270117100000_ok": "e" });
    expect(problems.map((problem) => problem.split("folder to ")[1])).toEqual(["20270117100500_one", "20270117101000_two"]);
  });

  it.each(["spoilers", "2027_spoilers", "20270230090000_spoilers", "20270118090000"])("refuses %s, which has no valid date or name", (name) => {
    expect(check({ ...BASE, [name]: "c" })[0]).toContain("valid date");
  });

  it("refuses a date more than 24 hours ahead", () => {
    const problems = check({ ...BASE, "20270118090001_spoilers": "c" });
    expect(problems[0]).toContain("more than 24 hours ahead");
    expect(problems[0]).toContain("20270117090500_spoilers");
  });

  it("keeps merged migrations that share a date", () => {
    const base = { "20261226090000_comments": "a", "20261226090000_reasons": "b" };
    expect(check({ ...base, "20261226090500_next": "c" }, {}, base)).toEqual([]);
  });
});

describe("merged migrations stay as they are (#451)", () => {
  const { "20270116090000_reports": reports, ...withoutReports } = BASE;

  it("refuses an edited one", () => {
    expect(check({ ...BASE, "20270116090000_reports": "changed" })).toEqual([expect.stringContaining("was edited")]);
  });

  it("refuses a deleted one", () => {
    expect(check(withoutReports)).toEqual([expect.stringContaining("20270116090000_reports is already merged and was deleted")]);
  });

  it("refuses a renamed one with a single message", () => {
    expect(check({ ...withoutReports, "20270117090500_reports": reports })).toEqual([
      expect.stringContaining("was renamed to 20270117090500_reports"),
    ]);
  });

  it("allows a correction on the exceptions list, and still checks the new name", () => {
    const exceptions = { "20270116090000_reports": "merged out of order" };
    expect(check({ ...withoutReports, "20270117090500_reports": reports }, { exceptions })).toEqual([]);
    expect(check({ ...withoutReports, "20270115090000_reports": reports }, { exceptions })).toHaveLength(1);
  });

  it("can take back a merged date that is far in the future", () => {
    const base = { ...BASE, "20280117090000_typo": "c" };
    const exceptions = { "20280117090000_typo": "wrong year" };
    expect(check({ ...BASE, "20270117090500_typo": "c" }, { exceptions }, base)).toEqual([]);
  });

  it("accepts a listed migration that is already on main when it comes back to development", () => {
    expect(check({ ...BASE, "20270101090000_hotfix": "c" }, { exceptions: { "20270101090000_hotfix": "ran on staging" } })).toEqual([]);
  });
});

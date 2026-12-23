import { describe, expect, it } from "vitest";
import {
  checkUniversityEmail,
  DEFAULT_UNIVERSITY_DOMAINS,
  isUniversityEmail,
  suggestUniversityDomain,
  universityEmailMessage,
} from "../src/university";

const domains = [...DEFAULT_UNIVERSITY_DOMAINS];
const config = { universityEmailDomains: domains, staffEmailDomains: ["arel.edu.tr"] };

describe("isUniversityEmail", () => {
  it.each(["ali@istanbularel.edu.tr", "Ayse@ARel.edu.tr", " ali@arel.edu.tr"])("accepts %j", (email) => {
    expect(isUniversityEmail(email.trim(), domains)).toBe(true);
  });

  it.each(["ali@gmail.com", "ali@sub.arel.edu.tr", "ali@arel.edu.tr.evil.com", "arel.edu.tr", "@arel.edu.tr"])("refuses %j", (email) => {
    expect(isUniversityEmail(email, domains)).toBe(false);
  });
});

describe("suggestUniversityDomain", () => {
  it.each([
    ["aliistanbularel.edu.tr", "ali@istanbularel.edu.tr"],
    ["aliarel.edu.tr", "ali@arel.edu.tr"],
    ["ali@arel.edu.com", "ali@arel.edu.tr"],
    ["ali@istanbularel.edu", "ali@istanbularel.edu.tr"],
    ["ali@istanbularel.edu.rt", "ali@istanbularel.edu.tr"],
    ["ali@istanbulrel.edu.tr", "ali@istanbularel.edu.tr"],
  ])("%j → %j", (typed, suggested) => {
    expect(suggestUniversityDomain(typed, domains)).toBe(suggested);
  });

  it.each(["ali@gmail.com", "ali@istanbularel.edu.tr", "ali", "", "ali@"])("suggests nothing for %j", (typed) => {
    expect(suggestUniversityDomain(typed, domains)).toBeNull();
  });
});

describe("checkUniversityEmail", () => {
  it("tells students, staff and other addresses apart", () => {
    expect(checkUniversityEmail("ali@istanbularel.edu.tr", config)).toEqual({ kind: "university", staff: false });
    expect(checkUniversityEmail("hoca@arel.edu.tr", config)).toEqual({ kind: "university", staff: true });
    expect(checkUniversityEmail("ali@arel.edu.com", config)).toEqual({ kind: "other", suggestion: "ali@arel.edu.tr" });
    expect(checkUniversityEmail("ali@gmail.com", config)).toEqual({ kind: "other", suggestion: null });
  });

  it("names the allowed domains in its message", () => {
    expect(universityEmailMessage(domains)).toBe("Use your university email (@istanbularel.edu.tr or @arel.edu.tr).");
  });
});

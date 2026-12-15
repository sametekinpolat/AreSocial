import { afterEach, describe, expect, it } from "vitest";
import { checkStaffDomainsConfig, staffEmailDomains } from "@/lib/staff-domains";

describe("UNIVERSITY_STAFF_EMAIL_DOMAINS (#138)", () => {
  afterEach(() => {
    delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
  });

  it("reads a comma-separated list, lower-cased and trimmed, with an optional @", () => {
    process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = " Uni.edu.tr , @hospital.uni.edu.tr,,";
    expect(staffEmailDomains()).toEqual(["uni.edu.tr", "hospital.uni.edu.tr"]);
    expect(() => checkStaffDomainsConfig()).not.toThrow();
  });

  it("is fine unset: self-service is just off", () => {
    expect(staffEmailDomains()).toEqual([]);
    expect(() => checkStaffDomainsConfig()).not.toThrow();
  });

  it("stops startup on entries that aren't domain names", () => {
    for (const bad of ["uni", "*.uni.edu.tr", "uni.edu.tr/staff", "ada@uni.edu.tr"]) {
      process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = `uni.edu.tr,${bad}`;
      expect(() => checkStaffDomainsConfig(), bad).toThrow(/UNIVERSITY_STAFF_EMAIL_DOMAINS/);
    }
  });
});

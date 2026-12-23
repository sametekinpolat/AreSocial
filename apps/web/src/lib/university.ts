import { isValidDomain } from "@aresocial/shared/badges";
import { DEFAULT_UNIVERSITY_DOMAINS, parseDomains, type UniversityConfig } from "@aresocial/shared/university";
import { staffEmailDomains } from "@/lib/staff-domains";

type Env = Record<string, string | undefined>;

/**
 * University-only membership (#274): UNIVERSITY_EMAIL_DOMAINS, comma
 * separated, exact matches (default istanbularel.edu.tr, arel.edu.tr).
 * UNIVERSITY_STAFF_EMAIL_DOMAINS (#138) stays the staff subset.
 */
export function universityEmailDomains(env: Env = process.env): string[] {
  const listed = parseDomains(env.UNIVERSITY_EMAIL_DOMAINS);
  return listed.length ? listed : [...DEFAULT_UNIVERSITY_DOMAINS];
}

/** The address domains the web's forms read; `GET /api/v1/config` adds the upload switches. */
export function appConfig(): UniversityConfig {
  return { universityEmailDomains: universityEmailDomains(), staffEmailDomains: staffEmailDomains() };
}

/** Fails startup on a malformed list, rather than letting the wrong addresses sign up. */
export function checkUniversityDomainsConfig(env: Env = process.env): void {
  const bad = universityEmailDomains(env).filter((d) => !isValidDomain(d));
  if (bad.length) {
    throw new Error(
      `UNIVERSITY_EMAIL_DOMAINS has entries that aren't domain names: ${bad.join(", ")}. ` +
        "List domains like uni.edu.tr, separated by commas."
    );
  }
}

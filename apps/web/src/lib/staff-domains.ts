import { isValidDomain, parseStaffDomains } from "@aresocial/shared/badges";

/**
 * University staff email domains for self-service staff verification
 * (#138): UNIVERSITY_STAFF_EMAIL_DOMAINS, comma-separated, exact matches
 * only. Empty turns self-service off; global moderators can still assign
 * titles by hand.
 */
export function staffEmailDomains(): string[] {
  return parseStaffDomains(process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS);
}

/** Fails startup on a malformed list, rather than verifying against the wrong domains. */
export function checkStaffDomainsConfig(): void {
  const bad = staffEmailDomains().filter((d) => !isValidDomain(d));
  if (bad.length) {
    throw new Error(
      `UNIVERSITY_STAFF_EMAIL_DOMAINS has entries that aren't domain names: ${bad.join(", ")}. ` +
        "List domains like uni.edu.tr, separated by commas."
    );
  }
}

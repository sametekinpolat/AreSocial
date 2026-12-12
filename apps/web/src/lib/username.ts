/**
 * What people type when naming someone: "ada", "@ada", "u/ada", " Ada ".
 * Returns the bare username. Lookups stay exact otherwise (usernames are
 * stored as chosen).
 */
export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^(?:@|u\/)/i, "").trim();
}

/** What resolving a report removes: null for a report about a person only. */
export type ReportedContent = "post" | "comment" | null;

/**
 * Why a moderator can't resolve a report, or null when they can (#407).
 * Resolving removes the reported post or comment, so it needs "manage posts",
 * like removing it directly. The server refuses with these words, and both
 * clients show them beside the disabled Resolve button.
 */
export function resolveBlockedReason(content: ReportedContent, canManagePosts: boolean): string | null {
  if (!content || canManagePosts) return null;
  return `You don't have permission to remove ${content}s. Leave this report for another moderator, or dismiss it if nothing is wrong.`;
}

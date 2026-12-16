/**
 * The files of a data export (#157) and what each one holds. The README in
 * every ZIP is generated from this list, and the collector's return type is
 * keyed by it, so a new file can't be added without describing it.
 */
export const EXPORT_FILES = {
  "profile.json":
    "Your account: id, username, display name, email and when it was verified, when you joined, karma (posts and comments), your profile picture and banner, your preferences (language, theme) and, if you are a global moderator, since when.",
  "sign-in-methods.json":
    "How you sign in: whether a password is set, and the names of linked providers such as GitHub. Passwords and tokens are never included.",
  "posts.json":
    "Every post you wrote, including drafts, removed posts and ones you deleted: community, title, text, formatted content, link, flags, votes, dates, earlier versions from edits, and the photos (see media.json).",
  "comments.json":
    "Every comment you wrote, including deleted and removed ones: the post it is on, the comment it replies to, text, votes, dates and earlier versions from edits.",
  "votes.json": "Your upvotes and downvotes on posts and comments.",
  "saved.json":
    "Posts and comments you saved: their id, title and link. Other people's content is not copied.",
  "communities.json":
    "Communities you belong to, own or moderate, with your moderator permissions and the dates.",
  "invites.json": "Community invites you sent and received, with their status.",
  "blocks.json": "People you blocked, and when.",
  "reports.json":
    "Reports you filed: what you reported, the reason you gave and the status. Reports about you are not included, so reporters stay private.",
  "restrictions.json":
    "Bans and mutes you received in communities: the community, the type, the reason and the dates. Which moderator did it is not included.",
  "notifications.json": "Your notifications: type, who caused it (username), what it is about, and whether you read it.",
  "events.json": "Community events you signed up for.",
  "messages.json": "Direct messages you sent and received.",
  "activity-records.json":
    "Where your posts, comments, uploads, communities, reports, invites and sign-up came from, as kept for legal requests: the action, when, the IP address and port, and the browser or app. Kept for a limited time, then deleted. Only global moderators can look these up, with a stated reason, and only for a legal request, an account takeover or a serious harm case.",
  "sessions.json":
    "Every browser and app you signed in with (Settings → Devices), including ended ones: when it started and was last used, the address it signed in from and the last one seen, the approximate place and network looked up from that address, and when and why it ended. Kept for the same limited time as activity records.",
  "media.json":
    "Photos you uploaded (posts, comments, profile picture, banner), with their captions and dates. Each entry's `file` is its path in the media/ folder; it is the largest version AreSocial keeps, since the original upload is deleted after processing.",
} as const;

export type ExportFileName = keyof typeof EXPORT_FILES;

export const MEDIA_FOLDER = "media";

/** README.md of every export, listing each file. */
export function exportReadme(generatedAt: Date): string {
  const files = (Object.entries(EXPORT_FILES) as [string, string][])
    .map(([name, about]) => `- **${name}**: ${about}`)
    .join("\n");
  return `# Your AreSocial data

Generated ${generatedAt.toISOString()}.

This archive holds the personal data AreSocial keeps about your account, as
Turkey's data-protection law (KVKK, Law No. 6698, Article 11) and the GDPR
(Articles 15 and 20) allow you to ask for. The files are JSON, so other
programs can read them. Dates are ISO 8601 in UTC. Other people appear only
by username, where that gives context.

## Files

${files}
- **${MEDIA_FOLDER}/**: the photo files listed in media.json.

Questions about your data: Settings → Privacy, or contact the AreSocial team.
`;
}

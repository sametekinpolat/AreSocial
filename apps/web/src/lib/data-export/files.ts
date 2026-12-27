/**
 * The files of a data export (#157) and what each one holds. The README in
 * every ZIP is generated from this list, and the collector's return type is
 * keyed by it, so a new file can't be added without describing it.
 */
export const EXPORT_FILES = {
  "profile.json":
    "Your account: id, username, display name, email and when it was verified, when you joined, karma (posts and comments), your profile picture and banner, your preferences (language, theme, platform-update emails) and, if you are a global moderator, since when.",
  "agreements.json":
    "Which versions of the Terms of Service and Privacy Policy you accepted, and when; and every change to your email choices (such as platform-update emails), with when you made it.",
  "sign-in-methods.json":
    "How you sign in: whether a password is set, and the names of linked providers such as GitHub. Passwords and tokens are never included.",
  "posts.json":
    "Every post you wrote, including drafts, removed posts and ones you deleted: community, title, text, formatted content, link, flags, votes, dates, earlier versions from edits, and the photos (see media.json).",
  "comments.json":
    "Every comment you wrote, including deleted and removed ones: the post it is on (as a reference, see below), the comment it replies to, text, votes, dates and earlier versions from edits.",
  "votes.json":
    "Your upvotes and downvotes on posts and comments, as references (see below), and when you voted. Votes cast before AreSocial started keeping that time have none.",
  "saved.json":
    "Posts and comments you saved, as references (see below), and when you saved them.",
  "communities.json":
    "Communities you belong to, own or moderate, with your moderator permissions and the dates.",
  "invites.json": "Community invites you sent and received, with their status.",
  "blocks.json": "People you blocked, and when.",
  "reports.json":
    "Reports you filed: what you reported, the reason you gave and the status. Reports about you are not included, so reporters stay private.",
  "restrictions.json":
    "Bans and mutes you received in communities: the community, the type, the reason and the dates. Which moderator did it is not included.",
  "notifications.json": "Your notifications: type, who caused it (username), what it is about, and whether you read it.",
  "events.json": "Community events you signed up for: the event id, community, when it was created, its times and when you signed up.",
  "messages.json": "Direct messages you sent and received.",
  "activity-records.json":
    "Where your posts (including event announcements), comments, direct messages, uploads, communities, reports, invites and sign-up came from, as kept for legal requests: the action, when, the IP address and port, and the browser or app. Kept for a limited time, then deleted. Only global moderators can look these up, with a stated reason, and only for a legal request, an account takeover or a serious harm case.",
  "sessions.json":
    "Every browser and app you signed in with (Settings → Devices), including ended ones: when it started and was last used, the address it signed in from and the last one seen, the approximate place and network looked up from that address, the build number of the app, and when and why it ended. Kept for the same limited time as activity records.",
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

Your own posts, comments and messages are included in full. Other people's
posts and comments are never copied: where you voted on, saved or commented on
one, it appears only as a reference: its id, a link, the community and when it
was posted, next to when you acted on it.

## Files

${files}
- **${MEDIA_FOLDER}/**: the photo files listed in media.json.

Questions about your data: Settings → Privacy, or contact the AreSocial team.
`;
}

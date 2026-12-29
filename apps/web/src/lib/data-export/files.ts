/**
 * The files of a data export (#157) and what each one holds. The README in
 * every ZIP is generated from this list, and the collector's return type is
 * keyed by it, so a new file can't be added without describing it.
 */
export const EXPORT_FILES = {
  "profile.json":
    "Your account: id, username, display name, email and when it was verified, when you joined, karma (posts and comments), your profile picture and banner, your preferences (language, theme, platform-update emails, what your profile hides, who can message you) and, if you are a global moderator, since when.",
  "agreements.json":
    "Which versions of the Terms of Service and Privacy Policy you accepted, and when; and every change to your email choices (such as platform-update emails), with when you made it.",
  "sign-in-methods.json":
    "How you sign in: whether a password is set, and the linked accounts, such as GitHub, with your account id there. Passwords and tokens are never included.",
  "two-factor.json":
    "Two-factor authentication: when you switched it on, a reset that is scheduled, your methods, when your recovery codes were made and used, and the devices you chose to remember. The codes and secrets themselves are never included.",
  "badges.json":
    "Your badges and titles: how and when you got each one, and the staff email address you verified for it. Which moderator gave it is not included.",
  "posts.json":
    "Every post you wrote, including drafts, removed posts and ones you deleted: community, title, text, formatted content, link, flags, votes, dates, whether you deleted it or a moderator removed it, earlier versions from edits, and the photos (see media.json).",
  "comments.json":
    "Every comment you wrote, including deleted and removed ones: the post it is on (as a reference, see below), the comment it replies to, text, formatted content, votes, dates and earlier versions from edits.",
  "votes.json":
    "Your upvotes and downvotes on posts and comments, as references (see below), and when you voted. Votes cast before AreSocial started keeping that time have none.",
  "saved.json":
    "Posts and comments you saved, as references (see below), and when you saved them.",
  "communities.json":
    "Communities you belong to, own or moderate, with your moderator permissions and the dates.",
  "invites.json": "Community invites you sent and received, with their status.",
  "blocks.json": "People you blocked, and when.",
  "reports.json":
    "Reports you filed: what you reported (a reported message's id is also in messages.json), the reason you gave and the status. Reports about you are not included, so reporters stay private.",
  "restrictions.json":
    "Bans and mutes you received in communities: the community, the type, the reason and the dates. Which moderator did it is not included.",
  "notifications.json": "Your notifications: type, who caused it (username), what it is about (the post, comment, conversation, community, badge or report category), the reason a moderator gave, and whether you read it.",
  "events.json":
    "Community events you signed up for (the event id, community, when it was created, its times and when you signed up) and events you created (with their title and description).",
  "moderation-actions.json":
    "What you did as a moderator: the action, the community, when, and the id of the post or comment. The people concerned and the reasons you wrote are not included, because they are about someone else.",
  "messages.json":
    "Direct messages you sent and received. Each has a state: visible, deleted or removed (by a moderator). A message someone else sent has no text once it is deleted or removed, as in your inbox.",
  "activity-records.json":
    "Where your posts (including event announcements), comments, direct messages, uploads, communities, reports, invites and sign-up came from, as kept for legal requests: the action, when, the IP address and port, and the browser or app. Kept for a limited time, then deleted. Only global moderators can look these up, with a stated reason, and only for a legal request, an account takeover or a serious harm case.",
  "sessions.json":
    "Every browser and app you signed in with (Settings → Devices), including ended ones: when it started and was last used, the address it signed in from and the last one seen, the approximate place and network looked up from that address, the build number of the app, when and why it ended, and the notification types you muted on that phone. Kept for the same limited time as activity records.",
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
by username, where that gives context. In messages and notifications, someone
who is deleting their account has no name.

Your own posts, comments and messages are included in full. Other people's
posts and comments are never copied: where you voted on, saved or commented on
one, it appears only as a reference: its id, a link, the community and when it
was posted, next to when you acted on it.

## Files

${files}
- **${MEDIA_FOLDER}/**: the photo files listed in media.json.

## What is not included

- **Secrets**: your password, sign-in tokens, two-factor secrets and codes, and
  the address your phone gets notifications at. We keep them only to protect
  or serve your account, and a copy could be misused.
- **Who reported you, and which moderator made a decision about you**, to
  protect them.
- **Records kept as evidence**: photos you deleted, or that a moderator
  removed, may be kept for a limited time in case of an investigation or a
  legal request. The notes of such a case aren't included either, so that it
  isn't put at risk.

Questions about your data: Settings → Privacy, or contact the AreSocial team.
`;
}

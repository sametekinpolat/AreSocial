/** The directory's Joined, most members first (#207), on web and in the app. */
export const byMembers = (a: MemberCounts, b: MemberCounts) => b.memberCount - a.memberCount || b.postCount - a.postCount;
type MemberCounts = { memberCount: number; postCount: number };

/** The directory's search (#421), in the words both clients show. */
export const COMMUNITY_SEARCH = {
  yours: "Your communities",
  others: "Other communities",
  more: "These are the best matches. Type more to narrow it down.",
  error: "Couldn't search communities",
} as const;

/** What to say when no community matches `q`, and whether to offer the name for a new one. */
export function noCommunityMatch(q: string, nameCheck: { name: string; taken: boolean } | null) {
  const none = `No community matches “${q}”`;
  if (!nameCheck) return { description: `${none}. Try another word.`, offer: null };
  return nameCheck.taken
    ? { description: `${none}, but the name c/${nameCheck.name} is already taken.`, offer: null }
    : { description: `${none}. Maybe it's waiting for you to start it?`, offer: nameCheck.name };
}

/** Deleting a community hides it (#399); global moderators can bring it back for this long. */
export const COMMUNITY_RESTORE_DAYS = 30;

/** What deleting a community does, in the words both clients show before the owner confirms. */
export const COMMUNITY_DELETION = {
  effect: "Hides the community with all its posts, comments and events from everyone, including you.",
  undo: `Nothing is erased. The AreSocial team can bring it back within ${COMMUNITY_RESTORE_DAYS} days if you ask them. Its name stays taken.`,
  /** The notification to the community's moderators, after "c/name". */
  notice: `was deleted by its owner. The AreSocial team can bring it back within ${COMMUNITY_RESTORE_DAYS} days if you ask them.`,
  alternative: "Only want to stop new posts? Close the community instead: people can still read it, and you can reopen it.",
} as const;

/** Closures by the global moderators (#408), in the words both clients show. */
export const COMMUNITY_CLOSURE = {
  /** The notice in the community's settings, and the refusal when its owner tries to reopen it. */
  byPlatform: "The AreSocial team closed this community. Its owner can't reopen it.",
  /** Before a global moderator closes it. */
  effect: "It stays readable, but nobody can post, comment, vote or join. The owner is told why and can't reopen it.",
  /** To a global moderator, about a community that is closed but not by the AreSocial team. */
  ownerCanReopen: "Its owner can reopen this community. Close it for AreSocial to prevent that.",
  reasonLabel: "Reason (shown to the owner)",
  reasonRequired: "Write a reason. It is shown to the owner.",
} as const;

/** "Closed" for moderators, saying when it was the AreSocial team. */
export const closedLabel = (community: { closedByPlatform?: boolean }) =>
  community.closedByPlatform ? "Closed by AreSocial" : "Closed";

/** A global moderator acts for AreSocial, except in a community they own: there they count as its owner. */
export const governsForPlatform = (viewer: { isGlobalModerator: boolean; isCommunityOwner: boolean }) =>
  viewer.isGlobalModerator && !viewer.isCommunityOwner;

/** Whether someone who governs the community may reopen it. */
export const canReopenCommunity = (
  community: { closedByPlatform: boolean },
  viewer: { isGlobalModerator: boolean; isCommunityOwner: boolean }
) => !community.closedByPlatform || governsForPlatform(viewer);

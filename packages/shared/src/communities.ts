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

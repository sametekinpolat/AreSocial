/** What a mute and a ban do, in the words both clients show (#401). */
export const RESTRICTION_EFFECTS = {
  MUTE: "Can't post or comment.",
  BAN: "Removed from the community. Can't join, post or comment.",
} as const;

/** What a banned person sees where Join would be, and the API's message for anything a ban stops. */
export const BANNED_MESSAGE = "You are banned from this community.";

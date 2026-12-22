import { z } from "zod";

/**
 * Profile visibility (#317): three switches in Settings → Privacy that hide a
 * list on the user's profile from everyone but them and global moderators.
 * The posts and comments themselves stay visible where they were posted.
 */
export const PROFILE_PRIVACY_KEYS = ["hidePosts", "hideComments", "hideCommunities"] as const;
export type ProfilePrivacyKey = (typeof PROFILE_PRIVACY_KEYS)[number];

/** The three switches, all off by default. */
export type ProfilePrivacy = Record<ProfilePrivacyKey, boolean>;

export const DEFAULT_PROFILE_PRIVACY: ProfilePrivacy = { hidePosts: false, hideComments: false, hideCommunities: false };

/** The profile lists a switch hides. */
export type ProfileSection = "posts" | "comments" | "communities";

export const PROFILE_SECTION_OF: Record<ProfilePrivacyKey, ProfileSection> = {
  hidePosts: "posts",
  hideComments: "comments",
  hideCommunities: "communities",
};

/** Which lists are hidden from the viewer on a profile (`false` for the owner and global moderators). */
export type ProfileHidden = Record<ProfileSection, boolean>;

export const NOTHING_HIDDEN: ProfileHidden = { posts: false, comments: false, communities: false };

/** Settings text: says plainly that only the profile list is hidden, not the content. */
export const PROFILE_PRIVACY_LABELS: Record<ProfilePrivacyKey, { label: string; hint: string }> = {
  hidePosts: {
    label: "Hide my posts",
    hint: "Your posts stay visible in their communities, with your name. Only the list on your profile is hidden.",
  },
  hideComments: {
    label: "Hide my comments",
    hint: "Your comments stay visible under their posts, with your name. Only the list on your profile is hidden.",
  },
  hideCommunities: {
    label: "Hide the communities I'm in",
    hint: "Communities you moderate are still listed, as they are on each community's page.",
  },
};

/** What others see in place of a hidden list: "u/ada has made their posts private." */
export const profileHiddenMessage = (username: string, section: ProfileSection) =>
  `u/${username} has made their ${section} private.`;

/** What the owner and global moderators see above a list others can't see. */
export const hiddenFromOthersMessage = (isOwnProfile: boolean, username: string) =>
  isOwnProfile
    ? "Hidden from others. Only you and global moderators can see this list."
    : `Hidden from others. u/${username} made this list private; you see it as a global moderator.`;

/** `PUT /api/v1/me/profile-privacy`: any of the switches; the ones left out keep their value. */
export const ProfilePrivacySchema = z
  .object({
    hidePosts: z.boolean().optional(),
    hideComments: z.boolean().optional(),
    hideCommunities: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "Pick a setting to change." });

export type ProfilePrivacyInput = z.infer<typeof ProfilePrivacySchema>;

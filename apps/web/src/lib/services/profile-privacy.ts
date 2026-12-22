import type { ProfilePrivacyResponse } from "@aresocial/shared/api";
import { PREFERENCE_KEYS } from "@aresocial/shared/preferences";
import {
  DEFAULT_PROFILE_PRIVACY,
  NOTHING_HIDDEN,
  PROFILE_PRIVACY_KEYS,
  ProfilePrivacySchema,
  type ProfileHidden,
  type ProfilePrivacy,
} from "@aresocial/shared/validations/profile-privacy";
import { prisma } from "@/lib/prisma";
import { isGlobalModerator } from "@/lib/services/moderation";
import { guard, invalid, ok, type ServiceResult } from "@/lib/services/result";

const privacySelect = { hidePosts: true, hideComments: true, hideCommunities: true } as const;

/** Settings → Privacy → Profile visibility (#317). All off for someone who never saved a preference. */
export async function getProfilePrivacy(userId: string): Promise<ProfilePrivacyResponse> {
  const row = await prisma.userPreference.findUnique({ where: { userId }, select: privacySelect });
  return row ?? { ...DEFAULT_PROFILE_PRIVACY };
}

/**
 * Changes any of the three switches. Each switch that actually changes gets
 * a PreferenceChange row (#308), in the same transaction as the change.
 */
export async function setProfilePrivacy(userId: string, input: unknown): Promise<ServiceResult<ProfilePrivacyResponse>> {
  const parsed = ProfilePrivacySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Pick a setting to change.");
  const changes = parsed.data;
  return guard("setProfilePrivacy", "Couldn't save the setting. Please try again.", () =>
    prisma.$transaction(async (tx) => {
      const before = (await tx.userPreference.findUnique({ where: { userId }, select: privacySelect })) ?? DEFAULT_PROFILE_PRIVACY;
      const after = await tx.userPreference.upsert({
        where: { userId },
        create: { userId, ...changes },
        update: changes,
        select: privacySelect,
      });
      const changed = PROFILE_PRIVACY_KEYS.filter((key) => before[key] !== after[key]);
      if (changed.length) {
        await tx.preferenceChange.createMany({
          data: changed.map((key) => ({ userId, key: PREFERENCE_KEYS[key], value: after[key] })),
        });
      }
      return ok("Saved.", after);
    })
  );
}

/** What a profile hides from this viewer, and what it hides from others that this viewer still sees. */
export type ProfileVisibility = { hidden: ProfileHidden; hiddenFromOthers: ProfileHidden };

const sectionsOf = (p: ProfilePrivacy): ProfileHidden => ({
  posts: p.hidePosts,
  comments: p.hideComments,
  communities: p.hideCommunities,
});

/**
 * The one rule for #317: a list is hidden when its owner switched it off and
 * the viewer is neither the owner nor a global moderator (who needs it for
 * moderation). The owner and global moderators see it, marked "Hidden from
 * others". Guests (`viewerId` null) never see hidden lists.
 */
export async function getProfileVisibility(ownerId: string, viewerId: string | null): Promise<ProfileVisibility> {
  const privacy = sectionsOf(await getProfilePrivacy(ownerId));
  if (!privacy.posts && !privacy.comments && !privacy.communities) {
    return { hidden: NOTHING_HIDDEN, hiddenFromOthers: NOTHING_HIDDEN };
  }
  const seesAll = viewerId !== null && (viewerId === ownerId || (await isGlobalModerator(viewerId)));
  return seesAll ? { hidden: NOTHING_HIDDEN, hiddenFromOthers: privacy } : { hidden: privacy, hiddenFromOthers: NOTHING_HIDDEN };
}

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { fail, type ServiceResult } from "@/lib/services/result";
import {
  assignBadge,
  createBadge,
  deleteBadge,
  findUsersForBadges,
  revokeBadge,
  setBadgeActive,
  updateBadge,
} from "@/lib/services/badges";
import {
  cancelStaffVerification,
  changeStaffTitle,
  requestStaffVerification,
} from "@/lib/services/staff-verification";

/**
 * Badge management (#138). Every service checks that the caller is a
 * global moderator; these only add the session.
 */

const SIGNED_OUT = fail("FORBIDDEN", "You must be logged in.");

async function asModerator<T>(run: (userId: string) => Promise<ServiceResult<T>>): Promise<ServiceResult<T>> {
  const session = await auth();
  if (!session?.user?.id) return SIGNED_OUT;
  const result = await run(session.user.id);
  // Badges show on profiles, posts and comments everywhere.
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function createBadgeAction(input: unknown) {
  return asModerator((id) => createBadge(id, input));
}

export async function updateBadgeAction(input: unknown) {
  return asModerator((id) => updateBadge(id, input));
}

export async function setBadgeActiveAction(badgeId: string, active: boolean) {
  return asModerator((id) => setBadgeActive(id, badgeId, active));
}

export async function deleteBadgeAction(badgeId: string) {
  return asModerator((id) => deleteBadge(id, badgeId));
}

export async function assignBadgeAction(input: unknown) {
  return asModerator((id) => assignBadge(id, input));
}

export async function revokeBadgeAction(input: unknown) {
  return asModerator((id) => revokeBadge(id, input));
}

export async function findUsersForBadgesAction(query: string) {
  const session = await auth();
  if (!session?.user?.id) return SIGNED_OUT;
  return findUsersForBadges(session.user.id, query);
}

// ─── Self-service staff verification (any signed-in user) ─────────────────

async function asUser<T>(run: (userId: string) => Promise<ServiceResult<T>>): Promise<ServiceResult<T>> {
  const session = await auth();
  if (!session?.user?.id) return SIGNED_OUT;
  const result = await run(session.user.id);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function requestStaffVerificationAction(input: { badgeId: string; email: string }) {
  return asUser((id) => requestStaffVerification(id, input));
}

export async function cancelStaffVerificationAction() {
  return asUser((id) => cancelStaffVerification(id));
}

export async function changeStaffTitleAction(badgeId: string) {
  return asUser((id) => changeStaffTitle(id, { badgeId }));
}

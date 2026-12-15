"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { limitAction } from "@/lib/action-limits";
import { blockUser, unblockUser } from "@/lib/services/blocks";
import { toActionState, type ActionState } from "@/lib/services/result";

const SIGNED_OUT: ActionState = { error: "Please log in to block people." };

async function viewerId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

// A block changes what every page shows the viewer, so refresh them all.

export async function blockUserAction(userId: string): Promise<ActionState> {
  const blockerId = await viewerId();
  if (!blockerId) return SIGNED_OUT;
  const limited = await limitAction("block", blockerId);
  if (limited) return toActionState(limited);

  const result = await blockUser(blockerId, { userId });
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}

export async function unblockUserAction(userId: string): Promise<ActionState> {
  const blockerId = await viewerId();
  if (!blockerId) return SIGNED_OUT;
  const limited = await limitAction("block", blockerId);
  if (limited) return toActionState(limited);

  const result = await unblockUser(blockerId, { userId });
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}

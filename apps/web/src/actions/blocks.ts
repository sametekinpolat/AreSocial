"use server";

import { revalidatePath } from "next/cache";
import { limitAction } from "@/lib/action-limits";
import { blockUser, unblockUser } from "@/lib/services/blocks";
import { toActionState, type ActionState } from "@/lib/services/result";
import { requireViewer } from "@/lib/viewer";

const SIGNED_OUT = "Please log in to block people.";

// A block changes what every page shows the viewer, so refresh them all.

export async function blockUserAction(userId: string): Promise<ActionState> {
  const { userId: blockerId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const limited = await limitAction("block", blockerId);
  if (limited) return toActionState(limited);

  const result = await blockUser(blockerId, { userId });
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}

export async function unblockUserAction(userId: string): Promise<ActionState> {
  const { userId: blockerId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const limited = await limitAction("block", blockerId);
  if (limited) return toActionState(limited);

  const result = await unblockUser(blockerId, { userId });
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}

"use server";

import { revalidatePath } from "next/cache";
import { type ServiceResult } from "@/lib/services/result";
import { setUploadSwitch } from "@/lib/services/upload-switches";
import { requireViewer } from "@/lib/viewer";

/** Upload switches (#331). The service checks that the caller is a global moderator. */
export async function setUploadSwitchAction(input: unknown): Promise<ServiceResult> {
  const session = await requireViewer("You must be logged in.");
  if (session.refused) return session.refused;
  const result = await setUploadSwitch(session.user.id, input);
  if (result.ok) revalidatePath("/moderation/uploads");
  return result;
}

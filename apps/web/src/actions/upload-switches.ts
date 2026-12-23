"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { fail, type ServiceResult } from "@/lib/services/result";
import { setUploadSwitch } from "@/lib/services/upload-switches";

/** Upload switches (#331). The service checks that the caller is a global moderator. */
export async function setUploadSwitchAction(input: unknown): Promise<ServiceResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("FORBIDDEN", "You must be logged in.");
  const result = await setUploadSwitch(session.user.id, input);
  if (result.ok) revalidatePath("/moderation/uploads");
  return result;
}

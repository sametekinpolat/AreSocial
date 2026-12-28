import { signOut } from "next-auth/react";
import { toast } from "@/components/ui/toast";
import { callAction } from "@/lib/call-action";
import { leaveWithoutWarning } from "@/lib/unsent-drafts";

/** Signs out from an account menu; without this a failed request does nothing at all (#370). */
export async function signOutOrToast() {
  const stay = leaveWithoutWarning();
  const failed = await callAction(() => signOut());
  if (!failed) return;
  stay();
  toast.error(failed.error);
}

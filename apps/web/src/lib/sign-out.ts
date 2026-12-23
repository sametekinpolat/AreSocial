import { signOut } from "next-auth/react";
import { toast } from "@/components/ui/toast";
import { callAction } from "@/lib/call-action";

/** Signs out from an account menu; without this a failed request does nothing at all (#370). */
export async function signOutOrToast() {
  const failed = await callAction(() => signOut());
  if (failed) toast.error(failed.error);
}

"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { clearPendingEmail } from "@/lib/pending-email";

/**
 * After a server-side sign-in, refresh the client session and move on with a
 * soft navigation. The route guard still redirects to onboarding or
 * set-password when the account needs it.
 */
export function useFinishSignIn() {
  const router = useRouter();
  const { update } = useSession();
  return async (to: string) => {
    clearPendingEmail("verify", "login");
    await update();
    router.replace(to);
    router.refresh();
  };
}

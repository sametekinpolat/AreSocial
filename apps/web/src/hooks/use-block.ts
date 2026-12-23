"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { callAction } from "@/lib/call-action";
import { toast } from "@/components/ui/toast";
import { blockUserAction, unblockUserAction } from "@/actions/blocks";

/** Block and unblock one user, with a toast and a page refresh (#89). */
export function useBlock(userId: string, handle: string) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function run(action: (id: string) => Promise<{ error?: string; success?: string }>, done: string) {
    startTransition(async () => {
      const result = await callAction(() => action(userId));
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(done);
      router.refresh();
    });
  }

  return {
    isPending,
    block: () => run(blockUserAction, `Blocked u/${handle}`),
    unblock: () => run(unblockUserAction, `Unblocked u/${handle}`),
  };
}

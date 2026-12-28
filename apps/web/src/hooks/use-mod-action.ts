"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ActionMessage } from "@/components/ui/inline-alert";
import { toast } from "@/components/ui/toast";
import { callAction } from "@/lib/call-action";

/**
 * Runs the actions of a mod tools tab whose lists come from the page's props
 * (#367). A successful action sends the page again, so `isPending` lasts until
 * the new list shows. A refused one loads it too: someone else may have
 * handled the item. A failed connection only shows the message.
 */
export function useModAction() {
  const router = useRouter();
  const [message, setMessage] = useState<ActionMessage>(null);
  const [isPending, startTransition] = useTransition();

  /** `done` is the toast when the server sends no text; `null` shows none. */
  function run(action: () => Promise<{ error?: string; success?: string }>, done: string | null, onSuccess?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(action);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        if (!("requestFailed" in result)) startTransition(() => router.refresh());
        return;
      }
      if (done !== null) toast.success(result.success ?? done);
      // Together with the new list, so an open form doesn't close before its row changes.
      if (onSuccess) startTransition(onSuccess);
    });
  }

  return {
    message,
    isPending,
    run,
    /** Says why an open form closed, unless a message already does. */
    explainClosed: (what: "post" | "comment" | "preview image") => setMessage((m) => m ?? { type: "error", text: formClosedText(what) }),
  };
}

/** Shown when the item of an open form was handled by someone else. */
export const formClosedText = (what: "post" | "comment" | "preview image" | "report") =>
  `That ${what} was ${what === "report" ? "handled" : "removed"} or is no longer in this list, so its form was closed.`;

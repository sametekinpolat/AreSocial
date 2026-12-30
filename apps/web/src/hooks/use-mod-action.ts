"use client";

import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";

/**
 * Runs the actions of a mod tools tab whose lists come from the page's props
 * (#367). A successful action sends the page again, so `isPending` lasts until
 * the new list shows. A refused one loads it too: someone else may have
 * handled the item. A failed connection only shows the message.
 */
export function useModAction() {
  const router = useRouter();
  const [message, setMessage] = useFormMessage("The change wasn't made.");
  const [isPending, send] = useSend();

  /** `done` is the toast when the server sends no text; `null` shows none. `onError` runs as the message shows. */
  function run(action: () => Promise<{ error?: string; success?: string }>, done: string | null, onSuccess?: () => void, onError?: () => void) {
    setMessage(null);
    send(async () => {
      const result = await callAction(action);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        onError?.();
        if (!("requestFailed" in result)) router.refresh();
        return;
      }
      if (done !== null) toast.success(result.success ?? done);
      // Together with the new list, so an open form doesn't close before its row changes.
      return onSuccess;
    });
  }

  return {
    message,
    isPending,
    run,
    /** Takes the message away, e.g. when its form opens for another item. */
    clearMessage: () => setMessage(null),
    /** Says why an open form closed, unless a message already does. */
    explainClosed: (what: "post" | "comment" | "preview image") => setMessage((m) => m ?? { type: "error", text: formClosedText(what) }),
  };
}

/** Shown when the item of an open form was handled by someone else. */
export const formClosedText = (what: "post" | "comment" | "preview image" | "report") =>
  `That ${what} was ${what === "report" ? "handled" : "removed"} or is no longer in this list, so its form was closed.`;

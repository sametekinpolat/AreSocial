"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionAlert } from "@/components/ui/inline-alert";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { resendVerificationEmailAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";

/** "Resend email" with a cooldown so people don't hammer the mailer. */
export function ResendVerification({ email }: { email: string | null }) {
  const [isPending, send] = useSend();
  const [message, setMessage] = useFormMessage("The verification email wasn't sent.");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  function resend() {
    if (!email || wait > 0) return;
    setMessage(null);
    send(async () => {
      const res = await callAction(() => resendVerificationEmailAction(email));
      if (res.error !== undefined) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.success });
        setWait(AUTH_LIMITS.resendWaitSeconds);
      }
    });
  }

  return (
    <div className="space-y-3">
      <ActionAlert message={message} />
      <Button
        type="button"
        size="md"
        variant="soft"
        onClick={resend}
        disabled={!email || isPending || wait > 0}
        className="w-full"
      >
        <RefreshCw className={isPending ? "animate-spin" : undefined} />
        {wait > 0 ? `Resend in ${wait}s` : isPending ? "Sending…" : "Resend email"}
      </Button>
    </div>
  );
}

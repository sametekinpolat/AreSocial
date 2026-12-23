"use client";

import { useEffect, useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionAlert, type ActionMessage } from "@/components/ui/inline-alert";
import { resendVerificationEmailAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";

/** Seconds before another email can be requested. */
const COOLDOWN = 60;

/** "Resend email" with a cooldown so people don't hammer the mailer. */
export function ResendVerification({ email }: { email: string | null }) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<ActionMessage>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  function resend() {
    if (!email || wait > 0) return;
    setMessage(null);
    startTransition(async () => {
      const res = await callAction(() => resendVerificationEmailAction(email));
      if (res?.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: "New link sent. It can take a minute to arrive." });
        setWait(COOLDOWN);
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

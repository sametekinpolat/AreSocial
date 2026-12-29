"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { cancelTwoFactorResetByLinkAction } from "@/actions/two-factor";
import { callAction } from "@/lib/call-action";
import { formatDateTime } from "@aresocial/shared/event-time";

/** The confirmation step of the emailed "Cancel the reset" link (#349). */
export function CancelTwoFactorResetForm({ token, takesEffectAt }: { token: string; takesEffectAt: string }) {
  const [isPending, send] = useSend();
  const [error, setError] = useFormError("The request wasn't cancelled.");
  const [done, setDone] = useState<string | null>(null);

  function cancel() {
    setError(null);
    send(async () => {
      const result = await callAction(() => cancelTwoFactorResetByLinkAction(token));
      if ("error" in result) setError(result.error);
      else setDone(result.success);
    });
  }

  if (done) {
    return (
      <div className="space-y-3 text-sm">
        <InlineAlert tone="success">{done}</InlineAlert>
        <p>
          Someone may be trying to get into your account. If you use your password anywhere else,{" "}
          <Link href="/forgot-password" className="font-semibold text-tint-text hover:underline">
            choose a new one
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-fg-muted">
        Two-factor authentication will be turned off on <strong className="text-fg">{formatDateTime(takesEffectAt)}</strong>, and
        every device will be signed out. Cancel it to keep everything as it is. If you asked for this, close this page.
      </p>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button size="md" className="w-full" onClick={cancel} disabled={isPending}>
        {isPending ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
        Cancel the reset
      </Button>
    </div>
  );
}

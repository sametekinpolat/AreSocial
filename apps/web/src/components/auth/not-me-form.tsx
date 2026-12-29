"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { confirmNotMeAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { formatDateTime } from "@aresocial/shared/event-time";
import type { NotMeLink, NotMeNext } from "@/lib/services/not-me";

const SIGNED_OUT = "Every session on your account is signed out, on the web and in the app.";

/** The confirmation step of "This wasn't me" (#266). */
export function NotMeForm({ token, signIn }: { token: string; signIn: NotMeLink }) {
  const [isPending, send] = useSend();
  const [error, setError] = useFormError("Your account wasn't secured.");
  const [next, setNext] = useState<NotMeNext | null>(null);

  function confirm() {
    setError(null);
    send(async () => {
      const result = await callAction(() => confirmNotMeAction(token));
      if (result.ok) setNext(result.data.next);
      else setError(result.error);
    });
  }

  if (next) {
    return (
      <div className="space-y-3 text-sm">
        <InlineAlert tone="success">
          {next === "reset" ? `${SIGNED_OUT} Your old password no longer works.` : SIGNED_OUT}
        </InlineAlert>
        {next === "log_in" ? (
          <p>
            <strong>Now log in with your username.</strong> Your account&apos;s email address changed after we sent you
            this link, so we left your password as it is. Change your password and email address at once.
          </p>
        ) : (
          <p>
            <strong>Now choose a new password.</strong> We sent a link to your account&apos;s email address. It works for{" "}
            {AUTH_LIMITS.passwordResetTtlMinutes} minutes. Choose a password you don&apos;t use anywhere else.
          </p>
        )}
        <p>
          Once you&apos;re back in, check <strong>Settings → Account</strong>: make sure the email address is yours and
          remove any linked sign-in (such as GitHub) you don&apos;t recognise.
        </p>
        <Button asChild size="md" variant={next === "log_in" ? "primary" : "outline"} className="w-full">
          {next === "log_in" ? <Link href="/login">Log in</Link> : <Link href="/forgot-password">Send a new link</Link>}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line p-3 text-sm">
        <p className="font-semibold">{signIn.label}</p>
        <p className="text-fg-muted">{signIn.origin}</p>
        <p className="text-fg-muted">{formatDateTime(signIn.signedInAt)}</p>
      </div>
      <p className="text-sm text-fg-muted">
        This signs your account out everywhere, including this sign-in, and turns off your current password. We&apos;ll
        email you a link to choose a new one.
      </p>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button size="md" variant="danger" className="w-full" onClick={confirm} disabled={isPending}>
        {isPending ? <Loader2 className="animate-spin" /> : <LogOut />}
        Sign out everywhere
      </Button>
    </div>
  );
}

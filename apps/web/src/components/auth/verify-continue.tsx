"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { continueAfterVerifyAction, type ContinueResult } from "@/actions/verify";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyConfirm } from "@/components/auth/verify-confirm";
import { VerifyStatus } from "@/components/auth/verify-status";
import { useFinishSignIn } from "@/hooks/use-finish-sign-in";
import { callAction } from "@/lib/call-action";
import { announceVerifiedSignIn } from "@/lib/verification-channel";

/**
 * Shown on /verify in the browser that registered (#155). Submits once on
 * load, so the user lands in the app signed in; the button is there for
 * browsers without JavaScript, and if the automatic submit is blocked.
 */
export function VerifyContinue({ token }: { token: string }) {
  // `formAction` is for browsers without JavaScript; `handleSubmit` can show an error (#370).
  const [posted, formAction] = useActionState(continueAfterVerifyAction, null);
  const [answer, setAnswer] = useState<ContinueResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const result = answer ?? posted;
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  const finish = useFinishSignIn();
  const signedIn = result !== null && "signedIn" in result;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    // eslint-disable-next-line no-restricted-syntax -- changes who is signed in: another page could open for the wrong account
    startTransition(async () => {
      const next = await callAction(() => continueAfterVerifyAction(null, formData));
      // A failed request says nothing about the link, so "Continue" stays.
      if ("requestFailed" in next) setError(next.error);
      else setAnswer(next);
    });
  }

  useEffect(() => {
    // Once only: React may run effects twice in development.
    if (submitted.current) return;
    submitted.current = true;
    form.current?.requestSubmit();
  }, []);

  const finished = useRef(false);
  useEffect(() => {
    if (!signedIn || finished.current) return;
    finished.current = true;
    // The tab still on "check your email" moves on too (#306).
    announceVerifiedSignIn();
    void finish("/");
  }, [signedIn, finish]);

  if (result && "confirm" in result) return <VerifyConfirm token={token} username={result.confirm.username} />;
  if (result && !("signedIn" in result)) return <VerifyStatus result={result} />;

  return (
    <AuthShell
      icon={<BadgeCheck />}
      iconTone="success"
      title="Confirming your email"
      description="One moment, we're signing you in."
    >
      <form ref={form} action={formAction} onSubmit={handleSubmit} className="space-y-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <input type="hidden" name="token" value={token} />
        <Button type="submit" size="md" className="w-full" disabled={pending || signedIn}>
          {pending || signedIn ? "Signing you in…" : "Continue"} <ArrowRight />
        </Button>
      </form>
    </AuthShell>
  );
}

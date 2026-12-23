"use client";

import { useActionState, useEffect, useRef } from "react";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { continueAfterVerifyAction } from "@/actions/verify";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyConfirm } from "@/components/auth/verify-confirm";
import { VerifyStatus } from "@/components/auth/verify-status";
import { useFinishSignIn } from "@/hooks/use-finish-sign-in";
import { announceVerifiedSignIn } from "@/lib/verification-channel";

/**
 * Shown on /verify in the browser that registered (#155). Submits once on
 * load, so the user lands in the app signed in; the button is there for
 * browsers without JavaScript, and if the automatic submit is blocked.
 */
export function VerifyContinue({ token }: { token: string }) {
  const [result, formAction, pending] = useActionState(continueAfterVerifyAction, null);
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  const finish = useFinishSignIn();
  const signedIn = result !== null && "signedIn" in result;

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
      <form ref={form} action={formAction}>
        <input type="hidden" name="token" value={token} />
        <Button type="submit" size="md" className="w-full" disabled={pending || signedIn}>
          {pending || signedIn ? "Signing you in…" : "Continue"} <ArrowRight />
        </Button>
      </form>
    </AuthShell>
  );
}

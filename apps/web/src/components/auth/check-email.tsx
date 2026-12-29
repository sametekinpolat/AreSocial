"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, MailCheck, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResendVerification } from "@/components/auth/resend-verification";
import { useFinishSignIn } from "@/hooks/use-finish-sign-in";
import { usePendingEmail } from "@/hooks/use-pending-email";
import { useVerificationStatus } from "@/hooks/use-verification-status";
import { savePendingEmail } from "@/lib/pending-email";

/**
 * "Check your email" after registering or logging in unverified. When this
 * browser registered (`watch`), the page ends itself once the link is opened
 * (#306): in another tab of this browser, that tab signed in, so this one
 * goes on too; anywhere else, it says so and offers to log in. It never
 * signs in by itself.
 *
 * The address comes from the page before, in this tab (#487). Opened without
 * one, the page can't send a new link; logging in brings the address back.
 */
export function CheckEmail({ failed, watch }: { failed: boolean; watch: boolean }) {
  const email = usePendingEmail("verify");
  const result = useVerificationStatus(watch);
  const finish = useFinishSignIn();
  const finished = useRef(false);

  useEffect(() => {
    if (result.status !== "signed-in" || finished.current) return;
    finished.current = true;
    // The route guard sends unfinished accounts to onboarding.
    void finish("/");
  }, [result.status, finish]);

  if (result.status === "signed-in") {
    return (
      <AuthShell
        icon={<BadgeCheck />}
        iconTone="success"
        title="Your email is verified"
        description="One moment, we're taking you in."
      />
    );
  }

  if (result.status === "verified") {
    return (
      <AuthShell
        icon={<BadgeCheck />}
        iconTone="success"
        title="Your email is verified"
        description={
          <>
            <strong className="font-semibold text-fg">{result.email}</strong> is confirmed. Log in to continue.
          </>
        }
      >
        <Button asChild size="md" className="w-full">
          <Link href="/login" onClick={() => savePendingEmail("login", result.email)}>
            Log in <ArrowRight />
          </Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      icon={failed ? <MailWarning /> : <MailCheck />}
      iconTone={failed ? "warning" : "tint"}
      title={failed ? "Your account is ready" : "Check your email"}
      description={
        email === null ? (
          failed ? "We couldn't send the confirmation link. Log in to get a new link." : "Open the confirmation link we sent you. Can't find it? Log in to get a new link."
        ) : (
          <>
            {failed ? "We couldn't send the confirmation link to " : "We sent a confirmation link to "}
            {email ? <strong className="font-semibold text-fg">{email}</strong> : "your email address"}.{" "}
            {failed ? "Try sending it again below." : watch ? "Open it to finish setting up. This page moves on by itself." : "Open it to finish setting up, then log in."}
          </>
        )
      }
    >
      <div className="space-y-4">
        {email !== null && (
          <>
            {!failed && <InlineAlert tone="info">Can&apos;t find it? Check spam, or resend after a minute.</InlineAlert>}
            <ResendVerification email={email ?? null} />
          </>
        )}
        <Button asChild variant="ghost" size="md" className="w-full">
          <Link href="/login">
            <ArrowLeft /> Back to log in
          </Link>
        </Button>
      </div>
    </AuthShell>
  );
}

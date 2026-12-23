"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, MailCheck, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResendVerification } from "@/components/auth/resend-verification";
import { useFinishSignIn } from "@/hooks/use-finish-sign-in";
import { useVerificationStatus } from "@/hooks/use-verification-status";

/**
 * "Check your email" after registering or logging in unverified. When this
 * browser registered (`watch`), the page ends itself once the link is opened
 * (#306): in another tab of this browser, that tab signed in, so this one
 * goes on too; anywhere else, it says so and offers to log in. It never
 * signs in by itself.
 */
export function CheckEmail({ email, failed, watch }: { email: string | null; failed: boolean; watch: boolean }) {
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
          <Link href={`/login?email=${encodeURIComponent(result.email)}`}>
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
        <>
          {failed ? "We couldn't send the confirmation link to " : "We sent a confirmation link to "}
          {email ? <strong className="font-semibold text-fg">{email}</strong> : "your email address"}.{" "}
          {failed ? "Try sending it again below." : watch ? "Open it to finish setting up. This page moves on by itself." : "Open it to finish setting up, then log in."}
        </>
      }
    >
      <div className="space-y-4">
        {!failed && <InlineAlert tone="info">Can&apos;t find it? Check spam, or resend after a minute.</InlineAlert>}
        <ResendVerification email={email} />
        <Button asChild variant="ghost" size="md" className="w-full">
          <Link href="/login">
            <ArrowLeft /> Back to log in
          </Link>
        </Button>
      </div>
    </AuthShell>
  );
}

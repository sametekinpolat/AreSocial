import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MailCheck, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResendVerification } from "@/components/auth/resend-verification";

export const metadata: Metadata = { title: "Check your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; sent?: string }>;
}) {
  const { email = null, sent } = await searchParams;
  const failed = sent === "0";

  return (
    <AuthShell
      icon={failed ? <MailWarning /> : <MailCheck />}
      iconTone={failed ? "warning" : "tint"}
      title={failed ? "Your account is ready" : "Check your email"}
      description={
        <>
          {failed ? "We couldn't send the confirmation link to " : "We sent a confirmation link to "}
          {email ? <strong className="font-semibold text-fg">{email}</strong> : "your email address"}.{" "}
          {failed ? "Try sending it again below." : "Open it to finish setting up, then log in."}
        </>
      }
    >
      <div className="space-y-4">
        {!failed && (
          <InlineAlert tone="info">Can&apos;t find it? Check spam, or resend after a minute.</InlineAlert>
        )}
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

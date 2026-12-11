import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { checkPasswordResetToken } from "@/lib/services/password-reset";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams;
  // Only checks the link: it is used up when the new password is saved.
  const link = await checkPasswordResetToken(token);

  if (!link.ok || !token) {
    return (
      <AuthShell
        icon={<CircleAlert />}
        iconTone="danger"
        title="That link didn't work"
        description={link.ok ? "This link is missing its token." : link.error}
      >
        <Button asChild size="md" className="w-full">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell icon={<KeyRound />} title="Choose a new password" description="You'll use it to log in from now on.">
      <ResetPasswordForm
        token={token}
        email={link.data.email}
        username={link.data.username}
        minLength={link.data.minLength}
      />
    </AuthShell>
  );
}

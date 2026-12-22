import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, ShieldAlert } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { CancelTwoFactorResetForm } from "@/components/auth/cancel-two-factor-reset-form";
import { Button } from "@/components/ui/button";
import { checkTwoFactorResetLink } from "@/lib/services/two-factor";

export const metadata: Metadata = { title: "Cancel the reset" };

/**
 * Opened from the "will be reset" email (#349). Works signed out. Only shows
 * a button: mail scanners open links, so opening the page changes nothing.
 */
export default async function TwoFactorResetPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams;
  const link = await checkTwoFactorResetLink(token);

  if (!link.ok || !token) {
    return (
      <AuthShell
        icon={<CircleAlert />}
        iconTone="danger"
        title="That link didn't work"
        description="The reset was already cancelled, or it has taken effect. If you didn't ask for it, choose a new password, then check two-factor authentication in Settings → Account."
      >
        <Button asChild size="md" className="w-full">
          <Link href="/forgot-password">Reset your password</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      icon={<ShieldAlert />}
      iconTone="danger"
      title="Didn't ask for this?"
      description="Someone told the AreSocial team they lost access to your account's two-factor authentication."
    >
      <CancelTwoFactorResetForm token={token} takesEffectAt={link.data.takesEffectAt} />
    </AuthShell>
  );
}

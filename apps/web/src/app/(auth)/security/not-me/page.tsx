import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import { NotMeForm } from "@/components/auth/not-me-form";
import { getRequestIp } from "@/lib/request-ip";
import { checkNotMeToken } from "@/lib/services/not-me";

export const metadata: Metadata = { title: "This wasn't me" };

/**
 * Opened from the new sign-in email (#266). Works signed out. Only shows
 * the sign-in and a button: mail scanners open links, so opening the page
 * changes nothing.
 */
export default async function NotMePage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams;
  const link = await checkNotMeToken(token, await getRequestIp());

  if (!link.ok || !token) {
    return (
      <AuthShell
        icon={<CircleAlert />}
        iconTone="danger"
        title="That link didn't work"
        description={link.ok ? "This link is missing its token." : link.error}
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
      title="Wasn't you?"
      description="Someone signed in to your account. If it wasn't you, they probably know your password."
    >
      <NotMeForm token={token} signIn={link.data} />
    </AuthShell>
  );
}

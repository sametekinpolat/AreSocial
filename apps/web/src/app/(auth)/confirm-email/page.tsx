import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleAlert, MailCheck } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import { SessionRefresh } from "@/components/settings/session-refresh";
import { confirmEmailChange } from "@/lib/services/settings";

export const metadata: Metadata = { title: "Confirm email" };

export default async function ConfirmEmailPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams;
  const result = await confirmEmailChange(token);
  const session = await auth();
  const next = session?.user ? { href: "/settings/account", label: "Back to settings" } : { href: "/login", label: "Log in" };

  return (
    <AuthShell
      icon={result.ok ? <MailCheck /> : <CircleAlert />}
      iconTone={result.ok ? "success" : "danger"}
      title={result.ok ? "Email updated" : "That link didn't work"}
      description={
        !result.ok
          ? result.error
          : result.data.kind === "membership"
            ? `Your university email is now ${result.data.email}.`
            : `You'll sign in with ${result.data.email} from now on.`
      }
    >
      {result.ok && session?.user && <SessionRefresh />}
      <Button asChild size="md" className="w-full">
        <Link href={next.href}>
          {next.label} <ArrowRight />
        </Link>
      </Button>
    </AuthShell>
  );
}

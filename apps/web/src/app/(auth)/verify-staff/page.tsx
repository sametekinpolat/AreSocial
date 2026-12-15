import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleAlert, GraduationCap } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import { confirmStaffVerification } from "@/lib/services/staff-verification";

export const metadata: Metadata = { title: "Confirm staff email" };

/** The link from the staff verification email (#138). */
export default async function VerifyStaffPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams;
  const result = await confirmStaffVerification(token);
  const session = await auth();
  const next = session?.user ? { href: "/settings/account", label: "Back to settings" } : { href: "/login", label: "Log in" };

  return (
    <AuthShell
      icon={result.ok ? <GraduationCap /> : <CircleAlert />}
      iconTone={result.ok ? "success" : "danger"}
      title={result.ok ? "Staff email confirmed" : "That link didn't work"}
      description={result.ok ? `Your profile, posts and comments now show the title ${result.data.title}.` : result.error}
    >
      <Button asChild size="md" className="w-full">
        <Link href={next.href}>
          {next.label} <ArrowRight />
        </Link>
      </Button>
    </AuthShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CircleAlert } from "lucide-react";
import { verifyEmailToken } from "@/lib/services/account";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "Verify email" };

export default async function VerifyPage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await props.searchParams;
  const result = await verifyEmailToken(token);

  if (!result.ok) return <StatusCard error={result.error} />;
  return <StatusCard success="Your email is confirmed. Log in to get started." />;
}

function StatusCard({ error, success }: { error?: string; success?: string }) {
  return (
    <AuthShell
      icon={success ? <BadgeCheck /> : <CircleAlert />}
      iconTone={success ? "success" : "danger"}
      title={success ? "You're verified" : "That link didn't work"}
      description={success ?? error}
    >
      <Button asChild size="md" className="w-full">
        <Link href="/login">
          Log in <ArrowRight />
        </Link>
      </Button>
    </AuthShell>
  );
}

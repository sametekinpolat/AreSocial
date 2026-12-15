import Link from "next/link";
import { ArrowRight, BadgeCheck, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import type { VerifyResult } from "@/actions/verify";

/** What /verify shows once the link has been checked (and no sign-in happened). */
export function VerifyStatus({ result }: { result: VerifyResult }) {
  const success = result.ok
    ? result.alreadyVerified
      ? "Your email was already confirmed. Log in to continue."
      : "Your email is confirmed. Log in to get started."
    : undefined;
  return (
    <AuthShell
      icon={success ? <BadgeCheck /> : <CircleAlert />}
      iconTone={success ? "success" : "danger"}
      title={success ? "You're verified" : "That link didn't work"}
      description={success ?? (result.ok ? undefined : result.error)}
    >
      <Button asChild size="md" className="w-full">
        <Link href="/login">
          Log in <ArrowRight />
        </Link>
      </Button>
    </AuthShell>
  );
}

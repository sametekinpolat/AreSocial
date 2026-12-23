import Link from "next/link";
import { ArrowRight, BadgeCheck, CircleAlert } from "lucide-react";
import { EMAIL_LINK_TEXT, SIGN_UP_LINK_TEXT } from "@aresocial/shared/email-links";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import type { VerifyResult } from "@/actions/verify";

/** What /verify shows once the link has been checked (and no sign-in happened). */
export function VerifyStatus({ result }: { result: VerifyResult }) {
  const success = result.ok
    ? result.alreadyVerified
      ? SIGN_UP_LINK_TEXT.alreadyVerified
      : SIGN_UP_LINK_TEXT.verified
    : undefined;
  return (
    <AuthShell
      icon={success ? <BadgeCheck /> : <CircleAlert />}
      iconTone={success ? "success" : "danger"}
      title={success ? SIGN_UP_LINK_TEXT.verifiedHeading : EMAIL_LINK_TEXT.badHeading}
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

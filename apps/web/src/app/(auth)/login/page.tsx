import { configuredOAuthProviders } from "@/lib/auth-providers";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { InlineAlert } from "@/components/ui/inline-alert";
import { supportEmail } from "@/lib/support";
import { safeCallbackUrl } from "@/lib/auth-redirect";
import {
  OAUTH_NOT_LINKED,
  OAUTH_NOT_LINKED_MESSAGE,
  SESSION_ENDED,
  SESSION_ENDED_MESSAGE,
} from "@/lib/services/sign-in-methods";

export const metadata: Metadata = { title: "Log in" };

/** Auth.js sends failed provider sign-ins back here with `?error=`. */
const SIGN_IN_ERRORS: Record<string, string> = {
  // Providers never create accounts (#274).
  [OAUTH_NOT_LINKED]: OAUTH_NOT_LINKED_MESSAGE,
  // Signed out while connecting a provider, or an old cookie was in the way (#392).
  [SESSION_ENDED]: SESSION_ENDED_MESSAGE,
  // A provider account whose email already has an AreSocial account: never
  // merged silently (#147).
  OAuthAccountNotLinked:
    "An account with that email already exists. Log in with your password, then connect it in Settings → Account → Sign-in methods.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string; deletion?: string; email?: string }>;
}) {
  const { callbackUrl, error, deletion, email } = await searchParams;
  const next = safeCallbackUrl(callbackUrl);

  return (
    <AuthShell
      title="Welcome back"
      description="Log in to catch up with your communities."
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="font-semibold text-tint-text hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {deletion === "scheduled" && (
        <InlineAlert tone="info" className="mb-4">
          Your account is scheduled for deletion and you&apos;ve been signed out everywhere. We emailed you the date. Changed your
          mind? Log in to cancel.
        </InlineAlert>
      )}
      <LoginForm
        callbackUrl={next}
        providers={configuredOAuthProviders()}
        supportEmail={supportEmail()}
        initialError={error ? (SIGN_IN_ERRORS[error] ?? null) : null}
        // From "Your email is verified" (#306): only the password is left to type.
        initialIdentifier={typeof email === "string" ? email.slice(0, 254) : undefined}
      />
    </AuthShell>
  );
}

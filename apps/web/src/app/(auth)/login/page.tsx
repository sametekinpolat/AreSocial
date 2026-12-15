import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { safeCallbackUrl } from "@/lib/auth-redirect";

export const metadata: Metadata = { title: "Log in" };

/** Auth.js sends failed provider sign-ins back here with `?error=`. */
const SIGN_IN_ERRORS: Record<string, string> = {
  // A provider account whose email already has an AreSocial account: never
  // merged silently (#147).
  OAuthAccountNotLinked:
    "An account with that email already exists. Log in with your password, then connect it in Settings → Account → Sign-in methods.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const { callbackUrl, error } = await searchParams;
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
      <LoginForm callbackUrl={next} initialError={error ? (SIGN_IN_ERRORS[error] ?? null) : null} />
    </AuthShell>
  );
}

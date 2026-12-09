import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { safeCallbackUrl } from "@/lib/auth-redirect";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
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
      <LoginForm callbackUrl={next} />
    </AuthShell>
  );
}

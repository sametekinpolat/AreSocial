import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LegalLinks } from "@/components/legal/legal-links";
import { RegisterForm } from "@/components/auth/register-form";
import { appConfig } from "@/lib/university";

export const metadata: Metadata = { title: "Create an account" };
// The allowed domains come from the environment at run time, not build time.
export const dynamic = "force-dynamic";

export default function RegisterPage() {
  return (
    <AuthShell
      title="Join AreSocial"
      description="Sign up with your university email, confirm it, and you're in."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-tint-text hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <RegisterForm config={appConfig()} />
      <LegalLinks className="mt-6 justify-center" />
    </AuthShell>
  );
}

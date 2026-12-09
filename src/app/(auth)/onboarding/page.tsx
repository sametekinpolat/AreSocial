import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { OnboardingForm } from "@/components/auth/onboarding-form";

export const metadata: Metadata = { title: "Finish signing up" };

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AuthShell
      title="Almost there"
      description="Choose your username and confirm your email to finish setting up."
    >
      <OnboardingForm userId={session.user.id} email={session.user.email ?? ""} />
    </AuthShell>
  );
}

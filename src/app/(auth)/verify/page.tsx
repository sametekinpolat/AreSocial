import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CircleAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "Verify email" };

export default async function VerifyPage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const searchParams = await props.searchParams;
  const token = searchParams.token;

  if (!token) {
    return <StatusCard error="Invalid or missing verification token." />;
  }

  const existingToken = await prisma.verificationToken.findFirst({
    where: { token },
  });

  if (!existingToken) {
    return <StatusCard error="Verification token is invalid or has expired." />;
  }

  const hasExpired = new Date(existingToken.expires).getTime() < new Date().getTime();
  if (hasExpired) {
    return <StatusCard error="This link has expired. Log in to request a new one." />;
  }

  // Find user and verify
  const user = await prisma.user.findFirst({
    where: { email: existingToken.identifier },
  });

  if (!user) {
    return <StatusCard error="User associated with this token does not exist." />;
  }

  // Update user inside a transaction and clean up
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date() },
    }),
    prisma.verificationToken.delete({
      where: { token },
    }),
  ]);

  return (
    <StatusCard success="Your email is confirmed. Log in to get started." />
  );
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

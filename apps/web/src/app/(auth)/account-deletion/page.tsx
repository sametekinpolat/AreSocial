import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarX2 } from "lucide-react";
import { auth } from "@/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { AccountDeletionActions } from "@/components/auth/account-deletion-actions";
import { getDeletionStatus } from "@/lib/services/account-deletion";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account deletion" };

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

/**
 * The only screen an account waiting for deletion can open (#144): when it
 * happens, Cancel deletion, Sign out. The proxy sends every other page here.
 */
export default async function AccountDeletionPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");
  const status = await getDeletionStatus(userId);
  if (!status) redirect("/");

  return (
    <AuthShell
      icon={<CalendarX2 />}
      iconTone="danger"
      title={`Your account will be deleted on ${longDate(status.scheduledAt)}`}
      description={
        status.removesContent
          ? "Your profile, posts and comments are hidden until then. Cancel to get everything back exactly as it was."
          : "Your profile is hidden and your posts and comments show as [deleted] until then. Cancel to get everything back exactly as it was."
      }
    >
      <AccountDeletionActions />
    </AuthShell>
  );
}

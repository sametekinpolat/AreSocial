import { auth } from "@/auth";
import { AccountSettings } from "@/components/settings/account-settings";
import { DeleteAccountCard } from "@/components/settings/delete-account";
import { StaffVerificationCard } from "@/components/settings/staff-verification-card";
import { getStaffVerificationState } from "@/lib/services/staff-verification";
import { appConfig } from "@/lib/university";
import { loadSettings } from "../load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account settings" };

export default async function AccountSettingsPage(props: {
  searchParams: Promise<{ connected?: string; signInError?: string }>;
}) {
  const [settings, { connected, signInError }] = await Promise.all([loadSettings("account"), props.searchParams]);
  // loadSettings redirected if signed out.
  const session = await auth();
  const staff = await getStaffVerificationState(session!.user!.id!);
  return (
    <>
      <AccountSettings
        settings={settings}
        universityDomains={appConfig().universityEmailDomains}
        // Back from connecting a sign-in method (#147).
        connect={{ connected: connected === "1", signInError: typeof signInError === "string" ? signInError.slice(0, 64) : null }}
      />
      <StaffVerificationCard state={staff} />
      <DeleteAccountCard />
    </>
  );
}

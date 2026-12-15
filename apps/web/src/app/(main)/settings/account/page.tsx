import { AccountSettings } from "@/components/settings/account-settings";
import { DeleteAccountCard } from "@/components/settings/delete-account";
import { loadSettings } from "../load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account settings" };

export default async function AccountSettingsPage(props: {
  searchParams: Promise<{ connected?: string; signInError?: string }>;
}) {
  const [settings, { connected, signInError }] = await Promise.all([loadSettings("account"), props.searchParams]);
  return (
    <>
      <AccountSettings
        settings={settings}
        // Back from connecting a sign-in method (#147).
        connect={{ connected: connected === "1", signInError: typeof signInError === "string" ? signInError.slice(0, 64) : null }}
      />
      <DeleteAccountCard />
    </>
  );
}

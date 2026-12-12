import { AccountSettings } from "@/components/settings/account-settings";
import { loadSettings } from "../load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account settings" };

export default async function AccountSettingsPage() {
  const settings = await loadSettings("account");
  return <AccountSettings settings={settings} />;
}

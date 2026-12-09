import { PrivacySettings } from "@/components/settings/privacy-settings";
import { loadSettings } from "../load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy settings" };

export default async function PrivacySettingsPage() {
  await loadSettings("privacy");
  return <PrivacySettings />;
}

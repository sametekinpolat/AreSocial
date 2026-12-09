import { PreferencesSettings } from "@/components/settings/preferences-settings";
import { loadSettings } from "../load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Preferences settings" };

export default async function PreferencesSettingsPage() {
  await loadSettings("preferences");
  return <PreferencesSettings />;
}

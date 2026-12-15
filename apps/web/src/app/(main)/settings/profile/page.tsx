import { ProfileSettings } from "@/components/settings/profile-settings";
import { loadSettings } from "../load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile settings" };

export default async function ProfileSettingsPage() {
  const settings = await loadSettings("profile");
  return <ProfileSettings settings={settings} />;
}

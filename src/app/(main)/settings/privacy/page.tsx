import { auth } from "@/auth";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { listBlockedUsers } from "@/lib/services/blocks";
import { loadSettings } from "../load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy settings" };

export default async function PrivacySettingsPage() {
  await loadSettings("privacy");
  // loadSettings redirected guests, so there is a session here.
  const session = await auth();
  const blocked = await listBlockedUsers(session!.user!.id);
  return <PrivacySettings blocked={blocked} />;
}

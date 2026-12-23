import type { Metadata } from "next";
import { globalModeratorPage } from "@/lib/moderation/page-access";
import { TwoFactorPrompt } from "@/components/moderation/two-factor-prompt";
import { getUploadSwitchDetails } from "@/lib/services/upload-switches";
import { UploadSwitchesScreen } from "@/components/moderation/upload-switches-screen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Uploads" };

/** Photo and video upload switches (#331). Global moderators only. */
export default async function UploadSwitchesPage() {
  const { userId, ready } = await globalModeratorPage("/moderation/uploads");
  if (!ready) return <TwoFactorPrompt />;

  const switches = await getUploadSwitchDetails(userId);
  return <UploadSwitchesScreen switches={switches.ok ? switches.data : []} />;
}

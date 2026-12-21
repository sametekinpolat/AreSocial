import { auth } from "@/auth";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { listBlockedUsers } from "@/lib/services/blocks";
import { getMessagingSettings } from "@/lib/services/messages";
import { getDataExportState } from "@/lib/services/data-export";
import { formatBytes } from "@/lib/media/config";
import { loadSettings } from "../load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy settings" };

export default async function PrivacySettingsPage() {
  await loadSettings("privacy");
  // loadSettings redirected guests, so there is a session here.
  const session = await auth();
  const userId = session!.user!.id!;
  const [messaging, blocked, dataExport] = await Promise.all([
    getMessagingSettings(userId),
    listBlockedUsers(userId),
    getDataExportState(userId),
  ]);
  const size = dataExport.latest?.sizeBytes;
  return (
    <PrivacySettings
      whoCanMessage={messaging.whoCanMessage}
      blocked={blocked}
      dataExport={dataExport}
      exportSize={size ? formatBytes(size) : null}
    />
  );
}

import { useState } from "react";
import { Download } from "lucide-react-native";
import { Button, Screen, SectionCard, Text, useToast } from "@/components/ui";
import { useCheckForUpdate } from "@/hooks/use-app-update";
import { useAppUpdate } from "@/lib/app-update";
import { BUILD_LABEL } from "@/lib/config";
import { openOutside } from "@/lib/links";
import { useSession } from "@/providers/session";

/**
 * Replaces everything when this build is too old for the server (#432), for
 * guests and signed-in people alike. Coming back to the app checks again
 * (`useAppUpdateCheck`), and so does the button.
 */
export default function UpdateRequired() {
  const { downloadUrl } = useAppUpdate();
  const { status } = useSession();
  const check = useCheckForUpdate();
  const toast = useToast();
  const [checking, setChecking] = useState(false);

  async function checkAgain() {
    setChecking(true);
    await check();
    setChecking(false);
  }

  return (
    <Screen className="justify-center">
      <SectionCard
        icon={Download}
        title="Update AreSocial"
        description={`This version no longer works. Install the newest one to continue.${status === "signed-out" ? "" : " You'll stay signed in."}`}
      >
        {downloadUrl && (
          <Button block onPress={() => void openOutside(downloadUrl).catch(() => toast("Couldn't open the download page. Try again.", "danger"))}>
            Get the update
          </Button>
        )}
        <Button block variant="ghost" loading={checking} onPress={checkAgain}>
          Check again
        </Button>
        <Text variant="small" className="text-center">
          Installed: {BUILD_LABEL}
        </Text>
      </SectionCard>
    </Screen>
  );
}

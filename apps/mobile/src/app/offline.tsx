import { useState } from "react";
import { WifiOff } from "lucide-react-native";
import { Button, SectionCard, Screen } from "@/components/ui";
import { useSession } from "@/providers/session";

/** Shown when the saved session can't be checked because the server is unreachable. */
export default function Offline() {
  const { reload, signOut } = useSession();
  const [retrying, setRetrying] = useState(false);
  return (
    <Screen className="justify-center">
      <SectionCard
        icon={WifiOff}
        title="Can't reach AreSocial"
        description="Check your connection and try again. You're still signed in."
      >
        <Button
          block
          loading={retrying}
          onPress={async () => {
            setRetrying(true);
            await reload();
            setRetrying(false);
          }}
        >
          Try again
        </Button>
        <Button block variant="ghost" onPress={signOut}>
          Sign out
        </Button>
      </SectionCard>
    </Screen>
  );
}

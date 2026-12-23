import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { CircleAlert, WifiOff } from "lucide-react-native";
import { Button, SectionCard, Screen } from "@/components/ui";
import { useSession } from "@/providers/session";

const TEXT = {
  connection: {
    icon: WifiOff,
    title: "Can't reach AreSocial",
    description: "Check your connection and try again. You're still signed in.",
  },
  server: {
    icon: CircleAlert,
    title: "Something went wrong on our side",
    description: "Wait a minute and try again. You're still signed in.",
  },
};

/**
 * Shown when there is a saved session but no account to show yet, because it
 * couldn't be checked. Returning to the app checks again (#375).
 */
export default function Offline() {
  const { reload, signOut, offlineReason } = useSession();
  const [checking, setChecking] = useState(false);
  const running = useRef(false);

  const check = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setChecking(true);
    try {
      await reload();
    } finally {
      running.current = false;
      setChecking(false);
    }
  }, [reload]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => subscription.remove();
  }, [check]);

  return (
    <Screen className="justify-center">
      <SectionCard {...TEXT[offlineReason]}>
        <Button block loading={checking} onPress={check}>
          Try again
        </Button>
        <Button block variant="ghost" onPress={signOut}>
          Sign out
        </Button>
      </SectionCard>
    </Screen>
  );
}

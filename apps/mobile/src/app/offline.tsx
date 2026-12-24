import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { CircleAlert, LockKeyhole, WifiOff } from "lucide-react-native";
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
  storage: {
    icon: LockKeyhole,
    title: "Can't open your saved session",
    description: "Your phone didn't let AreSocial read it. Try again, or sign out and log in again.",
  },
};

/**
 * Shown when there is a saved session but no account to show yet, because it
 * couldn't be checked, or the phone couldn't read it (#373). Returning to the
 * app checks again (#375).
 */
export default function Offline() {
  const { status, reload, signOut, offlineReason } = useSession();
  const [checking, setChecking] = useState(false);
  const [leaving, setLeaving] = useState(false);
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

  // Takes a few seconds when the phone's storage doesn't answer.
  function leave() {
    setLeaving(true);
    void signOut();
  }

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => subscription.remove();
  }, [check]);

  return (
    <Screen className="justify-center">
      <SectionCard {...TEXT[status === "storage-error" ? "storage" : offlineReason]}>
        <Button block loading={checking} disabled={leaving} onPress={check}>
          Try again
        </Button>
        <Button block variant="ghost" loading={leaving} onPress={leave}>
          Sign out
        </Button>
      </SectionCard>
    </Screen>
  );
}

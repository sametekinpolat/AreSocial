import { Bell } from "lucide-react-native";
import { router } from "expo-router";
import { TabScreen } from "@/components/layout/tab-screen";
import { Button, EmptyState } from "@/components/ui";
import { useSession } from "@/providers/session";

/** Notifications: guests are asked to log in; the list itself comes with the app's notifications work. */
export default function Notifications() {
  const { status } = useSession();
  return (
    <TabScreen>
      {status === "signed-in" ? (
        <EmptyState
          icon={Bell}
          title="Notifications are on their way"
          description="Replies, mentions and community news will show up here soon."
        />
      ) : (
        <EmptyState
          icon={Bell}
          title="Log in to see your notifications"
          action={<Button onPress={() => router.push("/login")}>Log in</Button>}
        />
      )}
    </TabScreen>
  );
}

import { SafeAreaView } from "react-native-safe-area-context";
import { TabScreen } from "@/components/layout/tab-screen";
import { TopBar } from "@/components/layout/top-bar";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { Alerts } from "@/components/notifications/alerts";
import { useSession } from "@/providers/session";

/** The Alerts tab (#163): guests are asked to log in. */
export default function Notifications() {
  const { status } = useSession();
  if (status !== "signed-in") {
    return (
      <TabScreen>
        <SignInRequired bare title="Log in to see your notifications" />
      </TabScreen>
    );
  }
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <TopBar />
      <Alerts />
    </SafeAreaView>
  );
}

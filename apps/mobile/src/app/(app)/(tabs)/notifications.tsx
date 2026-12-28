import { SafeAreaView } from "react-native-safe-area-context";
import { TabScreen } from "@/components/layout/tab-screen";
import { TopBar } from "@/components/layout/top-bar";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { NotificationList } from "@/components/notifications/notification-list";
import { PushPrompt } from "@/components/notifications/push-prompt";
import { useLiveNotifications } from "@/hooks/use-live-notifications";
import { useSession } from "@/providers/session";

/** Notifications (#163): guests are asked to log in; the list stays current while the tab is open (#376). */
export default function Notifications() {
  const { status } = useSession();
  useLiveNotifications();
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
      <NotificationList header={<PushPrompt />} />
    </SafeAreaView>
  );
}

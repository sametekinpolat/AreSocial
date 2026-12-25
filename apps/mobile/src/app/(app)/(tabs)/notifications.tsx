import { useQueryClient } from "@tanstack/react-query";
import { TabScreen } from "@/components/layout/tab-screen";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { NotificationList } from "@/components/notifications/notification-list";
import { PushPrompt } from "@/components/notifications/push-prompt";
import { useLiveNotifications } from "@/hooks/use-live-notifications";
import { notificationKeys } from "@/hooks/use-notifications";
import { useSession } from "@/providers/session";

/** Notifications (#163): guests are asked to log in; the list stays current while the tab is open (#376). */
export default function Notifications() {
  const { status } = useSession();
  const queryClient = useQueryClient();
  useLiveNotifications();
  const refresh = () => queryClient.refetchQueries({ queryKey: notificationKeys.list, exact: true });
  return (
    <TabScreen onRefresh={status === "signed-in" ? refresh : undefined}>
      {status === "signed-in" ? (
        <>
          <PushPrompt />
          <NotificationList />
        </>
      ) : (
        <SignInRequired bare title="Log in to see your notifications" />
      )}
    </TabScreen>
  );
}

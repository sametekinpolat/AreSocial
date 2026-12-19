import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { TabScreen } from "@/components/layout/tab-screen";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { NotificationList } from "@/components/notifications/notification-list";
import { PushPrompt } from "@/components/notifications/push-prompt";
import { Button, EmptyState } from "@/components/ui";
import { notificationKeys } from "@/hooks/use-notifications";
import { useSession } from "@/providers/session";

/** Notifications (#163): guests are asked to log in; the list refreshes each time the tab opens. */
export default function Notifications() {
  const { status } = useSession();
  const queryClient = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      if (status === "signed-in") void queryClient.invalidateQueries({ queryKey: notificationKeys.list });
    }, [status, queryClient])
  );
  return (
    <TabScreen>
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

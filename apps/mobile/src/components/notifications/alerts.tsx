import { useCallback } from "react";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useLiveNotifications } from "@/hooks/use-live-notifications";
import { NotificationList, OpenTappedNotification } from "./notification-list";
import { PushPrompt } from "./push-prompt";

/** Your alerts, for the tab and for the screen a push opens over another one (#716): the list stays current while it is open (#376). */
export function Alerts() {
  useLiveNotifications();
  const { open } = useLocalSearchParams<{ open?: string }>();
  const navigation = useNavigation();
  // Its own params, also when another screen is already on top.
  const opened = useCallback(() => navigation.setParams({ open: undefined } as never), [navigation]);
  return (
    <>
      {open && <OpenTappedNotification key={open} id={open} onDone={opened} />}
      <NotificationList header={<PushPrompt />} />
    </>
  );
}

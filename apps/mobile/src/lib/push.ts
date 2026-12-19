import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";

/**
 * Push notifications (#273), the device side. The server keeps one Expo
 * push token per signed-in phone and sends what's new; this file asks for
 * permission, fetches the token and shows pushes. Kept apart from React so
 * tests can stand in for it.
 */

/** The EAS project the Expo push token belongs to (EXPO_PUBLIC_EAS_PROJECT_ID, app.config.js). */
const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;

/** False on simulators and in builds without an EAS project id: Settings says so instead of offering pushes. */
export const pushAvailable = Device.isDevice && !!projectId && Platform.OS !== "web";

export type PushPermission = "granted" | "denied" | "undetermined";

// While the app is open, pushes show as a banner too; the badge follows the server's count.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: true }),
});

/** Android needs a channel before the first push; the server sends to "default". */
async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Notifications",
    importance: AndroidImportance.HIGH,
  });
}

export async function getPushPermission(): Promise<PushPermission> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted" ? "granted" : status === "denied" ? "denied" : "undetermined";
}

/** Shows the system prompt (once; after a "no" the phone's settings decide). */
export async function requestPushPermission(): Promise<PushPermission> {
  await ensureChannel();
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted" ? "granted" : status === "denied" ? "denied" : "undetermined";
}

/** This phone's Expo push token, or null when pushes can't work here. */
export async function getPushToken(): Promise<string | null> {
  if (!pushAvailable || (await getPushPermission()) !== "granted") return null;
  await ensureChannel();
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

/** Calls back when the phone's push token changes (rare: reinstall, restore). */
export function onPushTokenChange(callback: () => void): () => void {
  const subscription = Notifications.addPushTokenListener(() => callback());
  return () => subscription.remove();
}

/** The web path a tapped push points at (`data.url`), once per push. */
export function onPushTapped(callback: (url: string) => void): () => void {
  const seen = new Set<string>();
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    const id = response.notification.request.identifier;
    const url = response.notification.request.content.data?.url;
    if (seen.has(id) || typeof url !== "string") return;
    seen.add(id);
    callback(url);
  };
  // A push that opened the app from closed, then any tapped while it runs.
  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}

export async function setAppBadge(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count).catch(() => false);
}

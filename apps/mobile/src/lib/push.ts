import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { isAboutOpenConversation, streamLive } from "@/lib/open-conversation";
import { withTimeLimit } from "@/lib/secure-tokens";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { AndroidImportance } from "expo-notifications";

/**
 * Push notifications (#273), the device side. The server keeps one Expo
 * push token per signed-in phone and sends what's new; this file asks for
 * permission, fetches the token and shows pushes. Kept apart from React so
 * tests can stand in for it.
 */

/** The EAS project the Expo push token belongs to (EXPO_PUBLIC_EAS_PROJECT_ID, app.config.js). */
const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;

/** Whether this build has Firebase (GOOGLE_SERVICES_FILE), which Android needs for a push token. */
const hasFirebase = (Constants.expoConfig?.extra?.push as { firebase?: boolean } | undefined)?.firebase === true;

/**
 * False on simulators, and in builds without an EAS project id or (on
 * Android) Firebase, like local APKs: nothing push-related runs then, and
 * Settings says pushes aren't available in this build.
 */
export function isPushAvailable(build: { isDevice: boolean; projectId?: string; os: string; firebase: boolean }): boolean {
  return build.isDevice && !!build.projectId && (build.os === "ios" || (build.os === "android" && build.firebase));
}

export const pushAvailable = isPushAvailable({ isDevice: Device.isDevice, projectId, os: Platform.OS, firebase: hasFirebase });

export type PushPermission = "granted" | "denied" | "undetermined";

/**
 * While the app is open, pushes show as a banner too, and the badge follows
 * the server's count. A message in the conversation on screen shows no banner
 * (#341), unless the live stream is down and can't have brought it (#378).
 */
export function foregroundPresentation(data: Record<string, unknown> | undefined) {
  const show = !(streamLive() && isAboutOpenConversation(data));
  return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: false, shouldSetBadge: true };
}

if (pushAvailable) {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => foregroundPresentation(notification.request.content.data),
  });
}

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

/** How long a sign-in waits for the last sign-out's `stopPushes`. */
export const STOP_PUSHES_WAIT_MS = 10_000;

let stopping: Promise<void> = Promise.resolve();
/** How often pushes were stopped, and tokens asked for: tells a token that arrives after a sign-out. */
let stops = 0;
let requests = 0;
/** The phone's own token as last reported, and how many of our requests for it are under way (#629). */
let deviceToken: unknown = null;
let asking = 0;

/**
 * Signing out (#372): this phone stops getting pushes, also after a restart
 * (the library would register it again by itself), and old alerts leave the
 * screen. Never throws. Without a connection Android can't delete its token;
 * pushes then stop once the server has ended the session.
 */
export function stopPushes(): Promise<void> {
  if (!pushAvailable) return Promise.resolve();
  stops++;
  deviceToken = null;
  stopping = Promise.allSettled([
    Notifications.setAutoServerRegistrationEnabledAsync(false),
    Notifications.unregisterForNotificationsAsync(),
    Notifications.dismissAllNotificationsAsync(),
  ]).then(() => undefined);
  return stopping;
}

/** Waits for a running `stopPushes`, which could delete a new token, but not for ever. */
async function pushesStopped() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, STOP_PUSHES_WAIT_MS);
  });
  await Promise.race([stopping, limit]);
  clearTimeout(timer);
}

/** This phone's Expo push token, or null when pushes can't work here. */
export async function getPushToken(): Promise<string | null> {
  if (!pushAvailable) return null;
  const request = ++requests;
  const started = stops;
  if ((await getPushPermission()) !== "granted") return null;
  await pushesStopped();
  await ensureChannel();
  if (stops !== started) return null;
  asking++;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId }).finally(() => asking--);
  if (stops === started) return data;
  // Signed out meanwhile, and fetching the token registered the phone again.
  // Unless the next account has asked for its own, stop it again.
  if (request === requests) await stopPushes();
  return null;
}

/**
 * Calls back when the phone's push token changes (rare: reinstall, restore).
 * Android also reports the token every time it is asked for (#629). Those
 * don't count, or a callback that asks for it would never stop.
 */
export function onPushTokenChange(callback: () => void): () => void {
  const subscription = Notifications.addPushTokenListener(({ data }) => {
    if (data === deviceToken) return;
    const answer = deviceToken === null && asking > 0;
    deviceToken = data;
    if (!answer) callback();
  });
  return () => subscription.remove();
}

/** Calls back with the data of every push that arrives while the app is open. */
export function onPushReceived(callback: (data: Record<string, unknown> | undefined) => void): () => void {
  if (!pushAvailable) return () => {};
  const subscription = Notifications.addNotificationReceivedListener((notification) => callback(notification.request.content.data));
  return () => subscription.remove();
}

/** The last pushes that were tapped, kept on this phone: only their ids and times (#488). */
const TAPPED_KEY = "aresocial.tapped-pushes";
const TAPPED_MAX = 20;

/** Read once per run. A phone that can't read it starts empty: an old push may then open again. */
let tapped: Promise<Set<string>> | undefined;

async function readTapped(): Promise<Set<string>> {
  try {
    const saved: unknown = JSON.parse((await withTimeLimit(SecureStore.getItemAsync(TAPPED_KEY))) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter((key): key is string => typeof key === "string") : []);
  } catch {
    return new Set();
  }
}

/**
 * A tapped push, once each: the web path it points at (`data.url`), and the
 * notification to mark read, if it opens what that one is about (#457).
 *
 * The library keeps the last tap and would hand it over each time the app
 * starts listening, such as after signing in, so it's cleared (#488). The list
 * above covers what clearing can't: a push that starts the app comes both as
 * the last tap and as an event, and Android brings its tap back when the
 * system has closed the app and it is opened again.
 */
export function onPushTapped(callback: (url: string, notificationId?: string) => void): () => void {
  let stopped = false;
  const handle = async (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    const known = await (tapped ??= readTapped());
    // Not cleared, so whoever listens next gets it.
    if (stopped) return;
    Notifications.clearLastNotificationResponse();
    const { date, request } = response.notification;
    // With its time: every push about one conversation can have the same id.
    const key = `${request.identifier}:${date}`;
    if (known.has(key)) return;
    known.add(key);
    for (const oldest of [...known].slice(0, -TAPPED_MAX)) known.delete(oldest);
    void SecureStore.setItemAsync(TAPPED_KEY, JSON.stringify([...known])).catch(() => {});

    const { url, notificationId } = request.content.data ?? {};
    if (typeof url === "string") callback(url, typeof notificationId === "string" ? notificationId : undefined);
  };
  // A push that opened the app from closed, then any tapped while it runs.
  void handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => void handle(response));
  return () => {
    stopped = true;
    subscription.remove();
  };
}

export async function setAppBadge(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count).catch(() => false);
}

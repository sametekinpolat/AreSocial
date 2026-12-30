import { useCallback, useEffect, useRef } from "react";
import type { Href } from "expo-router";
import { router, useSegments } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { PushSettingsResponse } from "@aresocial/shared/api";
import type { PushNotificationType } from "@aresocial/shared/validations/settings";
import { api } from "@/lib/api";
import { useAppUpdate } from "@/lib/app-update";
import { appPathForWebPath } from "@/lib/deep-links";
import {
  getPushPermission,
  getPushToken,
  onPushTapped,
  onPushTokenChange,
  pushAvailable,
  requestPushPermission,
  setAppBadge,
} from "@/lib/push";
import { useSession } from "@/providers/session";
import { commentKeys } from "./use-comments";
import { notificationKeys, reloadNotifications, useMarkRead, useUnreadCount } from "./use-notifications";
import { postKeys } from "./use-posts";

/** Push notifications on this phone (#273). */
export const pushKeys = {
  settings: ["push", "settings"] as const,
  permission: ["push", "permission"] as const,
  turnOn: ["push", "turn-on"] as const,
};

/**
 * Two choices kept on this phone. Each holds the id of the account that made
 * it and counts only for that account (#430); the last one to choose is
 * remembered.
 */
/** Set when the user turns pushes off in the app, so the next launch doesn't register again. */
export const PUSH_OFF_KEY = "aresocial.push-off";
/** Set once the notifications tab's "Turn on" card is dismissed or answered. */
export const PUSH_PROMPT_KEY = "aresocial.push-prompt-done";
/** What older builds saved instead of an account id. */
const NO_ACCOUNT = "1";

/** Whether this account made the choice. One without an account becomes this account's. */
async function isChoiceOf(userId: string | undefined, key: string): Promise<boolean> {
  const saved = await SecureStore.getItemAsync(key);
  if (saved !== NO_ACCOUNT) return !!saved && saved === userId;
  if (userId) await SecureStore.setItemAsync(key, userId).catch(() => {});
  return true;
}

export function usePushPermission() {
  return useQuery({ queryKey: pushKeys.permission, queryFn: getPushPermission, enabled: pushAvailable, staleTime: 0 });
}

export function usePushSettings() {
  const { status } = useSession();
  return useQuery({ queryKey: pushKeys.settings, queryFn: () => api.me.push.get(), enabled: status === "signed-in" && pushAvailable });
}

/** Whether the notifications tab should offer pushes: never asked, and not dismissed. */
export function usePushPrompt() {
  const userId = useSession().user?.id;
  const permission = usePushPermission();
  const queryKey = ["push", "prompt", userId];
  const done = useQuery({ queryKey, queryFn: () => isChoiceOf(userId, PUSH_PROMPT_KEY), enabled: !!userId });
  const queryClient = useQueryClient();
  return {
    show: pushAvailable && permission.data === "undetermined" && done.data === false,
    dismiss: async () => {
      if (!userId) return;
      await SecureStore.setItemAsync(PUSH_PROMPT_KEY, userId).catch(() => {});
      queryClient.setQueryData(queryKey, true);
    },
  };
}

/** Asks for permission if needed and registers this phone. Resolves with false when the user says no. */
export function useTurnOnPush() {
  const userId = useSession().user?.id;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: pushKeys.turnOn,
    mutationFn: async (): Promise<PushSettingsResponse | null> => {
      const permission = await requestPushPermission();
      queryClient.setQueryData(pushKeys.permission, permission);
      const token = permission === "granted" ? await getPushToken() : null;
      if (!token) return null;
      // Another account's "off" stays.
      if (await isChoiceOf(userId, PUSH_OFF_KEY).catch(() => true)) await SecureStore.deleteItemAsync(PUSH_OFF_KEY).catch(() => {});
      return api.me.push.register(token);
    },
    onSuccess: (settings) => {
      if (settings) queryClient.setQueryData(pushKeys.settings, settings);
    },
  });
}

export function useTurnOffPush() {
  const userId = useSession().user?.id;
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.me.push.unregister();
      if (userId) await SecureStore.setItemAsync(PUSH_OFF_KEY, userId).catch(() => {});
    },
    onSuccess: () => queryClient.setQueryData<PushSettingsResponse>(pushKeys.settings, { registered: false, mutedTypes: [] }),
  });
}

/** Saves which types this phone mutes. */
export function useSetMutedTypes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutedTypes: PushNotificationType[]) => {
      const token = await getPushToken();
      if (!token) throw new Error("Turn on notifications for AreSocial in your phone's settings first.");
      return api.me.push.register(token, mutedTypes);
    },
    onMutate: (mutedTypes) => {
      const before = queryClient.getQueryData<PushSettingsResponse>(pushKeys.settings);
      queryClient.setQueryData<PushSettingsResponse>(pushKeys.settings, { registered: true, mutedTypes });
      return { before };
    },
    onError: (_e, _v, context) => queryClient.setQueryData(pushKeys.settings, context?.before),
    onSuccess: (settings) => queryClient.setQueryData(pushKeys.settings, settings),
  });
}

/**
 * Opens the screen a tapped push points at; unknown paths go to Alerts. With
 * `?open=` Alerts then opens what that notification is about (#464).
 *
 * The chat or post already on screen stays, instead of getting a copy on top
 * (#489): `tap` tells it to show what is new, and posts and Alerts load again.
 * An open chat catches up by itself (#378).
 *
 * `onTabs`: one of the tabs is on screen, so Alerts is its tab. Over any other
 * screen that would add a second tab bar, so Alerts opens on its own (#716).
 */
export function openPushUrl(url: string, queryClient: QueryClient, onTabs: boolean) {
  const [pathname, search = ""] = url.split("?");
  const path = appPathForWebPath(pathname, search ? `?${search}` : "") ?? "/notifications";
  const open = path === "/notifications" ? new URLSearchParams(search).get("open") : null;
  const [, screen, id] = path.split(/[/?]/);
  const showsNew = !!id && (screen === "messages" || screen === "posts");
  const tapped = showsNew ? `${path}${path.includes("?") ? "&" : "?"}tap=${Date.now()}` : path;
  const isAlerts = path === "/notifications";
  const target = isAlerts && !onTabs ? "/alerts" : tapped;
  router.navigate((open ? { pathname: target, params: { open } } : target) as Href);
  if (isAlerts) void reloadNotifications(queryClient);
  if (id && screen === "posts") {
    void queryClient.invalidateQueries({ queryKey: postKeys.post(id) });
    void queryClient.invalidateQueries({ queryKey: commentKeys.all(id) });
  }
}

/**
 * Runs once in the signed-in app: registers this phone's token on launch
 * (unless this account turned pushes off here), when it changes, and when
 * notifications are allowed in the phone's settings (#376); opens tapped
 * pushes and marks what they were about read (#457), and keeps the icon badge
 * at the unread count.
 */
export function usePushSetup() {
  const { status, user } = useSession();
  const userId = user?.id;
  const signedIn = status === "signed-in";
  // A build that is too old doesn't register, or listen for a reason to (#432).
  const registers = useAppUpdate().status !== "update-required" && signedIn;
  const unread = useUnreadCount();
  const { mutate: markRead } = useMarkRead();
  const queryClient = useQueryClient();
  const onTabs = (useSegments() as string[])[1] === "(tabs)";

  const register = useCallback(async () => {
    try {
      // Here too, so an older build's answer goes to this account even if Alerts isn't opened.
      void isChoiceOf(userId, PUSH_PROMPT_KEY).catch(() => {});
      if (await isChoiceOf(userId, PUSH_OFF_KEY).catch(() => false)) return;
      const token = await getPushToken();
      if (!token) return;
      const settings = await api.me.push.register(token);
      // A load that started before would say this phone isn't registered.
      await queryClient.cancelQueries({ queryKey: pushKeys.settings });
      queryClient.setQueryData(pushKeys.settings, settings);
    } catch {
      // Tried again at the next launch.
    }
  }, [queryClient, userId]);

  useEffect(() => {
    if (!registers || !pushAvailable) return;
    void register();
    return onPushTokenChange(() => void register());
  }, [registers, register]);

  // Read again on every return to the app. The app's own switch registers by itself.
  const permission = usePushPermission().data;
  const lastPermission = useRef(permission);
  useEffect(() => {
    const before = lastPermission.current;
    lastPermission.current = permission;
    if (!registers || permission !== "granted" || !before || before === "granted") return;
    const registered = queryClient.getQueryData<PushSettingsResponse>(pushKeys.settings)?.registered;
    if (!registered && !queryClient.isMutating({ mutationKey: pushKeys.turnOn })) void register();
  }, [registers, permission, queryClient, register]);

  useEffect(() => {
    if (!pushAvailable) return;
    // Doesn't say which account it was for, so it never waits for the next one to sign in (#488).
    if (status === "signed-out") return onPushTapped(() => {});
    if (!signedIn) return;
    return onPushTapped((url, notificationId) => {
      openPushUrl(url, queryClient, onTabs);
      if (!notificationId) return;
      // The live connection may not be back yet, so the badge asks for itself.
      markRead(notificationId, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.unread }) });
    });
  }, [status, signedIn, markRead, queryClient, onTabs]);

  useEffect(() => {
    if (pushAvailable) void setAppBadge(signedIn ? unread : 0);
  }, [signedIn, unread]);
}

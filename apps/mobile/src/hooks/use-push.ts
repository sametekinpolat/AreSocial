import { useCallback, useEffect, useRef } from "react";
import type { Href } from "expo-router";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { useUnreadCount } from "./use-notifications";

/** Push notifications on this phone (#273). */
export const pushKeys = {
  settings: ["push", "settings"] as const,
  permission: ["push", "permission"] as const,
  turnOn: ["push", "turn-on"] as const,
};

/** Set when the user turns pushes off in the app, so the next launch doesn't register again. */
export const PUSH_OFF_KEY = "aresocial.push-off";
/** Set once the notifications tab's "Turn on" card is dismissed or answered. */
export const PUSH_PROMPT_KEY = "aresocial.push-prompt-done";

export function usePushPermission() {
  return useQuery({ queryKey: pushKeys.permission, queryFn: getPushPermission, enabled: pushAvailable, staleTime: 0 });
}

export function usePushSettings() {
  const { status } = useSession();
  return useQuery({ queryKey: pushKeys.settings, queryFn: () => api.me.push.get(), enabled: status === "signed-in" && pushAvailable });
}

/** Whether the notifications tab should offer pushes: never asked, and not dismissed. */
export function usePushPrompt() {
  const permission = usePushPermission();
  const done = useQuery({ queryKey: ["push", "prompt"], queryFn: async () => (await SecureStore.getItemAsync(PUSH_PROMPT_KEY)) === "1" });
  const queryClient = useQueryClient();
  return {
    show: pushAvailable && permission.data === "undetermined" && done.data === false,
    dismiss: async () => {
      await SecureStore.setItemAsync(PUSH_PROMPT_KEY, "1").catch(() => {});
      queryClient.setQueryData(["push", "prompt"], true);
    },
  };
}

/** Asks for permission if needed and registers this phone. Resolves with false when the user says no. */
export function useTurnOnPush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: pushKeys.turnOn,
    mutationFn: async (): Promise<PushSettingsResponse | null> => {
      const permission = await requestPushPermission();
      queryClient.setQueryData(pushKeys.permission, permission);
      const token = permission === "granted" ? await getPushToken() : null;
      if (!token) return null;
      await SecureStore.deleteItemAsync(PUSH_OFF_KEY).catch(() => {});
      return api.me.push.register(token);
    },
    onSuccess: (settings) => {
      if (settings) queryClient.setQueryData(pushKeys.settings, settings);
    },
  });
}

export function useTurnOffPush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.me.push.unregister();
      await SecureStore.setItemAsync(PUSH_OFF_KEY, "1").catch(() => {});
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

/** Opens the screen a tapped push points at; unknown paths go to Alerts. */
export function openPushUrl(url: string) {
  const [pathname, search = ""] = url.split("?");
  const path = appPathForWebPath(pathname, search ? `?${search}` : "") ?? "/notifications";
  router.push(path as Href);
}

/**
 * Runs once in the signed-in app: registers this phone's token on launch
 * (unless pushes were turned off here), when it changes, and when
 * notifications are allowed in the phone's settings (#376); opens tapped
 * pushes, and keeps the icon badge at the unread count.
 */
export function usePushSetup() {
  const { status } = useSession();
  const signedIn = status === "signed-in";
  // A build that is too old doesn't register, or listen for a reason to (#432).
  const registers = useAppUpdate().status !== "update-required" && signedIn;
  const unread = useUnreadCount();
  const queryClient = useQueryClient();

  const register = useCallback(async () => {
    try {
      if ((await SecureStore.getItemAsync(PUSH_OFF_KEY).catch(() => null)) === "1") return;
      const token = await getPushToken();
      if (!token) return;
      const settings = await api.me.push.register(token);
      // A load that started before would say this phone isn't registered.
      await queryClient.cancelQueries({ queryKey: pushKeys.settings });
      queryClient.setQueryData(pushKeys.settings, settings);
    } catch {
      // Tried again at the next launch.
    }
  }, [queryClient]);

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
    if (!signedIn || !pushAvailable) return;
    return onPushTapped(openPushUrl);
  }, [signedIn]);

  useEffect(() => {
    if (pushAvailable) void setAppBadge(signedIn ? unread : 0);
  }, [signedIn, unread]);
}

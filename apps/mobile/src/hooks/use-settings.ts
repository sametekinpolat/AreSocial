import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DataExportResponse, MeResponse, MySettingsResponse, ProfilePrivacyResponse, UserProfileResponse } from "@aresocial/shared/api";
import type { AddressChangeInput } from "@aresocial/shared/client";
import type { ProfilePrivacyInput } from "@aresocial/shared/validations/profile-privacy";
import type { SessionKind } from "@aresocial/shared/sessions";
import { api } from "@/lib/api";
import { uploader, type PickedFile } from "@/lib/uploads";
import { useSession } from "@/providers/session";
import { useThemePreference, type ThemePreference } from "@/theme/theme-provider";
import { profileKeys } from "./use-profile";
import { twoFactorKeys } from "./use-two-factor";

/**
 * Settings (#269): the web's Settings → Profile, Preferences, Account and
 * Privacy. A change that shows elsewhere (name, photo) is applied from the
 * API's answer, so it appears at once even if the reload after it fails (#375).
 */
export const settingsKeys = {
  all: ["me", "settings"] as const,
  dataExport: ["me", "settings", "data-export"] as const,
  staff: ["me", "settings", "staff"] as const,
  devices: ["me", "settings", "devices"] as const,
  email: ["me", "settings", "email"] as const,
  profilePrivacy: ["me", "settings", "profile-privacy"] as const,
};

/** Settings → Privacy → Profile visibility (#317). */
export function useProfilePrivacy() {
  return useQuery({ queryKey: settingsKeys.profilePrivacy, queryFn: () => api.me.profilePrivacy.get() });
}

/** Changes one or more switches; shows the change at once and puts it back if saving fails. */
export function useSetProfilePrivacy() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  return useMutation({
    mutationFn: (input: ProfilePrivacyInput) => api.me.profilePrivacy.set(input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: settingsKeys.profilePrivacy });
      const previous = queryClient.getQueryData<ProfilePrivacyResponse>(settingsKeys.profilePrivacy);
      if (previous) queryClient.setQueryData(settingsKeys.profilePrivacy, { ...previous, ...input });
      return { previous };
    },
    onError: (_, __, context) => queryClient.setQueryData(settingsKeys.profilePrivacy, context?.previous),
    onSuccess: async (data) => {
      queryClient.setQueryData(settingsKeys.profilePrivacy, data);
      // Your own profile shows the "Hidden from others" notes.
      if (user?.username) await queryClient.invalidateQueries({ queryKey: profileKeys.detail(user.username) });
    },
  });
}

export function useMySettings() {
  return useQuery({ queryKey: settingsKeys.all, queryFn: () => api.me.settings.get() });
}

/**
 * Shows a saved name or photo in the menus, Settings and your profile, then
 * reloads everything that carries it. Nothing waits for that: the save worked.
 */
function useApplyToAccount() {
  const queryClient = useQueryClient();
  const { reload, updateAccount, user } = useSession();
  return (
    account: Partial<Pick<MeResponse["user"], "name" | "image">>,
    profile: Partial<Pick<MySettingsResponse, "name" | "image" | "bannerImageUrl">> = account
  ) => {
    updateAccount({ user: account });
    queryClient.setQueryData<MySettingsResponse>(settingsKeys.all, (old) => old && { ...old, ...profile });
    void reload();
    void queryClient.invalidateQueries({ queryKey: settingsKeys.all, exact: true });
    if (user?.username) {
      const key = profileKeys.detail(user.username);
      queryClient.setQueryData<UserProfileResponse>(key, (old) => old && { ...old, user: { ...old.user, ...profile } });
      void queryClient.invalidateQueries({ queryKey: key });
    }
    void queryClient.invalidateQueries({ queryKey: ["posts"] });
    void queryClient.invalidateQueries({ queryKey: ["comments"] });
  };
}

/** Saves your display name. */
export function useUpdateProfile() {
  const apply = useApplyToAccount();
  return useMutation({
    mutationFn: (name: string) => api.me.updateProfile({ name }),
    onSuccess: ({ user }) => apply({ name: user.name }),
  });
}

export type SaveStep = "idle" | "uploading" | "processing" | "saving";

/** Uploads the picked avatar and/or banner (in parallel, like the web), then applies them. */
export function useSaveProfileImages(onStep: (step: SaveStep) => void) {
  const apply = useApplyToAccount();
  return useMutation({
    mutationFn: async ({ avatar, banner }: { avatar: PickedFile | null; banner: PickedFile | null }) => {
      onStep("uploading");
      const sending = new Set<string>();
      const onState = (key: string) => (state: { status: string }) => {
        if (state.status === "uploading") sending.add(key);
        else sending.delete(key);
        if (state.status === "processing" && sending.size === 0) onStep("processing");
      };
      const [a, b] = await Promise.all([
        avatar ? uploader.upload(avatar, "AVATAR", { onState: onState("avatar") }) : null,
        banner ? uploader.upload(banner, "BANNER", { onState: onState("banner") }) : null,
      ]);
      onStep("saving");
      return api.me.settings.setImages({ avatarId: a?.mediaId, bannerId: b?.mediaId });
    },
    onSuccess: ({ image, bannerImageUrl }) => apply({ image }, { image, bannerImageUrl }),
    onSettled: () => onStep("idle"),
  });
}

/** Contact and university addresses (#274), like the web's two cards. */
export function useEmailAddresses() {
  return useQuery({ queryKey: settingsKeys.email, queryFn: () => api.me.email.get() });
}

export function useEmailActions() {
  const queryClient = useQueryClient();
  const { reload, updateAccount } = useSession();
  const settled = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: settingsKeys.email }),
      queryClient.invalidateQueries({ queryKey: settingsKeys.all, exact: true }),
    ]);
  // 2FA may have been turned on elsewhere: then the form has to ask for a code (#394).
  const onError = () => queryClient.invalidateQueries({ queryKey: twoFactorKeys.status });
  return {
    /** Emails a link to a personal address; it becomes the contact address once opened. */
    addContact: useMutation({ mutationFn: (input: AddressChangeInput) => api.me.email.addContact(input), onSuccess: settled, onError }),
    cancelContact: useMutation({ mutationFn: () => api.me.email.cancelContact(), onSuccess: settled }),
    useUniversity: useMutation({
      mutationFn: () => api.me.email.useUniversity(),
      onSuccess: (addresses) => {
        queryClient.setQueryData(settingsKeys.email, addresses);
        updateAccount({ user: { email: addresses.email } });
        void settled();
        void reload();
      },
    }),
    changeUniversity: useMutation({ mutationFn: (input: AddressChangeInput) => api.me.universityEmail.change(input), onSuccess: settled, onError }),
    cancelUniversity: useMutation({ mutationFn: () => api.me.universityEmail.cancel(), onSuccess: settled }),
  };
}

/** Applies the theme at once, then saves it to the account; puts the old one back if saving fails. */
export function useSetTheme() {
  const { preference, setPreference } = useThemePreference();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (theme: ThemePreference) => api.me.settings.setTheme(theme),
    onMutate: (theme) => {
      const previous = preference;
      setPreference(theme);
      return { previous };
    },
    onError: (_error, _theme, context) => context && setPreference(context.previous),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.all, exact: true }),
  });
}

/** How often the screen checks on an export that is still being prepared, like the web. */
export const EXPORT_REFRESH_MS = 15_000;

export function useDataExport() {
  return useQuery({
    queryKey: settingsKeys.dataExport,
    queryFn: () => api.me.settings.dataExport.get(),
    refetchInterval: (query) => ((query.state.data as DataExportResponse | undefined)?.latest?.status === "PENDING" ? EXPORT_REFRESH_MS : false),
  });
}

export function useRequestDataExport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.me.settings.dataExport.request(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: settingsKeys.dataExport }),
  });
}

export function useStaffVerification() {
  return useQuery({ queryKey: settingsKeys.staff, queryFn: () => api.me.settings.staff.get() });
}

/** Verify, cancel a pending link, or change title; each refreshes the card and the profile's badges. */
export function useStaffActions() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const settled = async () => {
    await queryClient.invalidateQueries({ queryKey: settingsKeys.staff });
    if (user?.username) await queryClient.invalidateQueries({ queryKey: profileKeys.detail(user.username) });
  };
  return {
    verify: useMutation({
      mutationFn: (input: { badgeId: string; email: string }) => api.me.settings.staff.verify(input),
      onSuccess: settled,
    }),
    cancel: useMutation({ mutationFn: () => api.me.settings.staff.cancel(), onSuccess: settled }),
    changeTitle: useMutation({ mutationFn: (badgeId: string) => api.me.settings.staff.changeTitle(badgeId), onSuccess: settled }),
  };
}

/** Settings → Devices (#266): every browser and phone signed in, this phone marked `current`. */
export function useDevices() {
  return useQuery({ queryKey: settingsKeys.devices, queryFn: () => api.me.sessions.list() });
}

export function useSignOutDevices() {
  const queryClient = useQueryClient();
  const settled = () => queryClient.invalidateQueries({ queryKey: settingsKeys.devices });
  return {
    one: useMutation({
      mutationFn: (device: { kind: SessionKind; id: string }) => api.me.sessions.end(device.kind, device.id),
      onSettled: settled,
    }),
    others: useMutation({ mutationFn: () => api.me.sessions.endOthers(), onSettled: settled }),
  };
}

/**
 * Password (#269). Changing it ends every other session; this phone stays
 * signed in (the client stores the new access token), so the Devices list
 * is reloaded. It also cancels pending email and staff links (#395), so
 * those cards are too.
 */
export function usePasswordActions() {
  const queryClient = useQueryClient();
  const settled = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: settingsKeys.all, exact: true }),
      queryClient.invalidateQueries({ queryKey: settingsKeys.devices }),
      queryClient.invalidateQueries({ queryKey: settingsKeys.email }),
      queryClient.invalidateQueries({ queryKey: settingsKeys.staff }),
      // The delete screen, often open underneath, asks for a password once there is one.
      queryClient.invalidateQueries({ queryKey: ["me", "deletion-plan"] }),
    ]);
  return {
    change: useMutation({
      mutationFn: (input: { currentPassword: string; password: string; confirm: string }) => api.me.settings.changePassword(input),
      onSuccess: settled,
    }),
    add: useMutation({
      mutationFn: (input: { password: string; confirm: string }) => api.me.settings.addPassword(input),
      onSuccess: settled,
    }),
  };
}

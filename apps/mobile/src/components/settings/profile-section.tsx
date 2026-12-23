import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Camera, Check, ImagePlus, Lock, UserRound } from "lucide-react-native";
import type { MySettingsResponse } from "@aresocial/shared/api";
import { formatKarma, formatMonthYear } from "@aresocial/shared/format";
import { checkMediaFile, describeTypes, formatMb } from "@aresocial/shared/validations/media";
import { ProfileSettingsSchema, SETTINGS_LIMITS } from "@aresocial/shared/validations/settings";
import { Avatar, Button, Field, InlineAlert, Input, SectionCard, Text, useToast } from "@/components/ui";
import { uploadNotice } from "@aresocial/shared/upload-switches";
import { useUploadSwitches } from "@/hooks/use-app-config";
import { useUpdateProfile } from "@/hooks/use-profile";
import { useSaveProfileImages, type SaveStep } from "@/hooks/use-settings";
import { errorMessage } from "@/lib/errors";
import { mediaUrl } from "@/lib/media";
import { pickProfileImage, type PickedFile } from "@/lib/uploads";
import { useTheme } from "@/theme/theme-provider";

/** Settings → Profile (#269): avatar and banner, display name, and the account info that can't change. */
export function ProfileSection({ settings }: { settings: MySettingsResponse }) {
  const username = settings.username ?? "you";
  return (
    <>
      <ImagesCard username={username} image={settings.image} banner={settings.bannerImageUrl} />
      <DisplayNameCard name={settings.name} username={settings.username} />
      <SectionCard icon={Lock} title="Account info" description="Shown on your profile. These can't be changed.">
        <InfoRow label="Username" value={`u/${username}`} />
        <InfoRow label="Joined" value={formatMonthYear(settings.createdAt)} />
        <InfoRow
          label="Karma"
          value={`${formatKarma(settings.postKarma + settings.commentKarma)} (${formatKarma(settings.postKarma)} post · ${formatKarma(settings.commentKarma)} comment)`}
        />
      </SectionCard>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="small">{label}</Text>
      <Text variant="label" className="shrink text-right">
        {value}
      </Text>
    </View>
  );
}

/* ── Avatar + banner ─────────────────────────────────────────────────────── */

const STEP_LABEL: Record<SaveStep, string> = {
  idle: "Save images",
  uploading: "Uploading…",
  processing: "Processing…",
  saving: "Saving…",
};

function ImagesCard({ username, image, banner }: { username: string; image: string | null; banner: string | null }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [avatar, setAvatar] = useState<PickedFile | null>(null);
  const [bannerPick, setBanner] = useState<PickedFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<SaveStep>("idle");
  const save = useSaveProfileImages(setStep);
  const busy = step !== "idle" || save.isPending;
  const dirty = avatar !== null || bannerPick !== null;
  // Avatars and banners follow the photo upload switch (#331).
  const { switches, refresh: refreshSwitches } = useUploadSwitches({ refreshOnMount: true });
  const paused = uploadNotice(switches, "photos");
  const locked = busy || paused !== null;

  async function pick(purpose: "AVATAR" | "BANNER", source: "library" | "camera") {
    const picked = await pickProfileImage(source, purpose);
    if ("unavailable" in picked) return toast("Changing photos needs the latest version of the app.", "warning");
    if ("denied" in picked) {
      return toast(source === "camera" ? "Allow camera access in Settings to take a photo." : "Allow photo access in Settings to pick a photo.", "warning");
    }
    const file = picked.files[0];
    if (!file) return;
    const problem = checkMediaFile(purpose, file);
    setError(problem);
    if (!problem) (purpose === "AVATAR" ? setAvatar : setBanner)(file);
  }

  /** Library or camera; permission is asked only after this choice. */
  function choose(purpose: "AVATAR" | "BANNER") {
    Alert.alert(purpose === "AVATAR" ? "Change avatar" : "Change banner", undefined, [
      { text: "Choose from library", onPress: () => void pick(purpose, "library") },
      { text: "Take a photo", onPress: () => void pick(purpose, "camera") },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  function submit() {
    setError(null);
    save.mutate(
      { avatar, banner: bannerPick },
      {
        onSuccess: (result) => {
          setAvatar(null);
          setBanner(null);
          toast(result.message, "success");
        },
        onError: (e) => {
          setError(errorMessage(e));
          refreshSwitches(); // the refusal may mean photo uploads were just paused
        },
      }
    );
  }

  const bannerUri = bannerPick?.uri ?? (banner ? mediaUrl(banner) : null);
  return (
    <SectionCard
      icon={ImagePlus}
      title="Avatar & banner"
      description={`${describeTypes("AVATAR")}, up to ${formatMb(SETTINGS_LIMITS.imageMaxBytes)} each. Images are cropped and converted when saved.`}
    >
      <View className="overflow-hidden rounded-card border border-line">
        <View>
          {bannerUri ? (
            <Image source={{ uri: bannerUri }} contentFit="cover" accessibilityIgnoresInvertColors style={{ height: 112 }} />
          ) : (
            <View className="h-28 bg-tint opacity-90" />
          )}
          <View className="absolute right-2 top-2">
            <Button size="sm" variant="outline" icon={ImagePlus} disabled={locked} onPress={() => choose("BANNER")}>
              Change banner
            </Button>
          </View>
        </View>
        <View className="flex-row items-end gap-3 px-4 pb-4">
          <View className="-mt-9 rounded-full border-4 border-surface">
            <Avatar name={username} uri={avatar?.uri ?? image} size="xl" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change avatar"
              disabled={locked}
              onPress={() => choose("AVATAR")}
              className="absolute -bottom-1 -right-1 size-8 items-center justify-center rounded-full border border-line bg-surface"
            >
              <Camera size={16} color={colors.fg} />
            </Pressable>
          </View>
          <Text variant="strong" numberOfLines={1} className="flex-1 pb-1">
            {`u/${username}`}
          </Text>
        </View>
      </View>
      {paused && <InlineAlert>{paused}</InlineAlert>}
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      {dirty && (
        <View className="flex-row justify-end gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onPress={() => {
              setAvatar(null);
              setBanner(null);
              setError(null);
            }}
          >
            Discard
          </Button>
          <Button size="sm" loading={busy} disabled={locked} onPress={submit}>
            {STEP_LABEL[step]}
          </Button>
        </View>
      )}
    </SectionCard>
  );
}

/* ── Display name ────────────────────────────────────────────────────────── */

function DisplayNameCard({ name: saved, username }: { name: string | null; username: string | null }) {
  const [name, setName] = useState(saved ?? "");
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateProfile();
  const toast = useToast();
  const unchanged = name.trim() === (saved ?? "");
  const nearLimit = name.length > SETTINGS_LIMITS.nameMax - 10;

  function save() {
    const parsed = ProfileSettingsSchema.safeParse({ name });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your display name.");
      return;
    }
    setError(null);
    update.mutate(parsed.data.name ?? "", {
      onSuccess: () => toast("Profile saved", "success"),
      onError: (e) => setError(errorMessage(e)),
    });
  }

  return (
    <SectionCard icon={UserRound} title="Display name" description="Shown on your profile above your username.">
      <Field
        label="Display name"
        nativeID="display-name-label"
        error={error}
        hint={nearLimit ? `${name.length} / ${SETTINGS_LIMITS.nameMax}` : "Leave it empty to show just your username."}
      >
        <Input
          accessibilityLabelledBy="display-name-label"
          accessibilityLabel="Display name"
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          placeholder={username ?? "Your name"}
          maxLength={SETTINGS_LIMITS.nameMax}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={save}
          editable={!update.isPending}
        />
      </Field>
      <View className="flex-row justify-end">
        <Button size="sm" icon={Check} loading={update.isPending} disabled={unchanged || update.isPending} onPress={save}>
          Save
        </Button>
      </View>
    </SectionCard>
  );
}

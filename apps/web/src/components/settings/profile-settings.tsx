"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Camera, ExternalLink, ImagePlus, Loader2, Lock, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Cover } from "@/components/ui/cover";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/ui/section-card";
import { toast } from "@/components/ui/toast";
import { CommunityTheme } from "@/components/community/community-theme";
import { ReadOnlyRow } from "@/components/settings/read-only-row";
import { updateProfileAction } from "@/actions/settings";
import { applyProfileImagesAction } from "@/actions/media";
import { callAction } from "@/lib/call-action";
import { UploadError, uploadMedia, type UploadState } from "@/lib/media/upload-client";
import { uploadNotice } from "@aresocial/shared/upload-switches";
import { refreshUploadSwitches, useUploadSwitches } from "@/hooks/use-upload-switches";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { checkMediaFile, describeTypes, formatMb } from "@aresocial/shared/validations/media";
import type { AccountSettings } from "@/lib/services/settings";
import { SETTINGS_LIMITS } from "@aresocial/shared/validations/settings";
import { formatMonthYear } from "@/lib/format";
import { ViewerDate } from "@/components/viewer-clock";
import { formatKarma } from "@/lib/utils";

type ProfileSettingsData = Pick<
  AccountSettings,
  "username" | "name" | "image" | "bannerImageUrl" | "createdAt" | "postKarma" | "commentKarma"
>;

export function ProfileSettings({ settings }: { settings: ProfileSettingsData }) {
  const username = settings.username ?? "you";
  return (
    <>
      <ImagesCard username={username} image={settings.image} banner={settings.bannerImageUrl} />
      <DisplayNameCard name={settings.name} username={username} />
      <SectionCard icon={<Lock />} iconTone="neutral" title="Account info" description="Shown on your profile. These can't be changed.">
        <dl className="divide-y divide-line">
          <ReadOnlyRow label="Username">u/{username}</ReadOnlyRow>
          <ReadOnlyRow label="Joined">
            <ViewerDate date={settings.createdAt} format={formatMonthYear} />
          </ReadOnlyRow>
          <ReadOnlyRow label="Karma">
            {formatKarma(settings.postKarma + settings.commentKarma)}{" "}
            <span className="font-normal text-fg-subtle">
              ({formatKarma(settings.postKarma)} post · {formatKarma(settings.commentKarma)} comment)
            </span>
          </ReadOnlyRow>
        </dl>
      </SectionCard>
    </>
  );
}

/* ── Avatar + banner ─────────────────────────────────────────────────────── */

const ACCEPT = SETTINGS_LIMITS.imageTypes.join(",");

/** A picked file with its local object-URL preview, revoked when replaced or unmounted. */
function usePickedImage() {
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  React.useEffect(() => () => void (picked && URL.revokeObjectURL(picked.url)), [picked]);
  return [picked, (file: File | null) => setPicked(file ? { file, url: URL.createObjectURL(file) } : null)] as const;
}

type SaveStep = "idle" | "uploading" | "processing" | "saving";

const STEP_LABEL: Record<SaveStep, string> = {
  idle: "Save images",
  uploading: "Uploading…",
  processing: "Processing…",
  saving: "Saving…",
};

function ImagesCard({ username, image, banner }: { username: string; image: string | null; banner: string | null }) {
  const router = useRouter();
  const { update } = useSession();
  const [avatar, setAvatar] = usePickedImage();
  const [bannerPick, setBanner] = usePickedImage();
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<SaveStep>("idle");
  const avatarInput = React.useRef<HTMLInputElement>(null);
  const bannerInput = React.useRef<HTMLInputElement>(null);
  const dirty = avatar !== null || bannerPick !== null;
  const busy = step !== "idle";
  // Avatars and banners follow the photo upload switch (#331).
  const paused = uploadNotice(useUploadSwitches({ refreshOnMount: true }), "photos");
  const locked = busy || paused !== null;

  function pick(purpose: "AVATAR" | "BANNER", set: (file: File | null) => void) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = ""; // allow re-picking the same file
      if (!file) return;
      const problem = checkMediaFile(purpose, file);
      setError(problem);
      if (!problem) set(file);
    };
  }

  async function save() {
    if (!dirty || busy) return;
    setError(null);
    setStep("uploading");
    try {
      // Both upload in parallel; "processing" once every byte has been sent.
      const pending = new Set<string>();
      const onState = (key: string) => (state: UploadState) => {
        if (state.status === "uploading") pending.add(key);
        else pending.delete(key);
        if (state.status === "processing" && pending.size === 0) setStep("processing");
      };
      const [avatarUpload, bannerUpload] = await Promise.all([
        avatar ? uploadMedia(avatar.file, "AVATAR", { onState: onState("avatar") }) : null,
        bannerPick ? uploadMedia(bannerPick.file, "BANNER", { onState: onState("banner") }) : null,
      ]);
      setStep("saving");
      const result = await callAction(() =>
        applyProfileImagesAction({
          avatarId: avatarUpload?.mediaId,
          bannerId: bannerUpload?.mediaId,
        })
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setAvatar(null);
      setBanner(null);
      toast.fromResult(result);
      await update({}); // refresh the session's avatar; without data, update() only re-reads the old token
      router.refresh();
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "Images could not be saved. Please try again.");
      void refreshUploadSwitches(); // the refusal may mean photo uploads were just paused
    } finally {
      setStep("idle");
    }
  }

  return (
    <SectionCard
      icon={<ImagePlus />}
      title="Avatar & banner"
      description={`${describeTypes("AVATAR")}, up to ${formatMb(SETTINGS_LIMITS.imageMaxBytes)} each. Images are cropped and converted when saved.`}
    >
      <CommunityTheme name={username} color={null}>
        <div className="overflow-hidden rounded-card border border-line">
          <div className="group relative">
            <Cover src={bannerPick?.url ?? banner} className="h-28 sm:h-36" />
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="absolute right-2 top-2 bg-surface/90 backdrop-blur"
              onClick={() => bannerInput.current?.click()}
              disabled={locked}
            >
              <ImagePlus /> Change banner
            </Button>
          </div>
          <div className="flex items-end gap-3 px-4 pb-4">
            <div className="relative -mt-9">
              <Avatar
                name={username}
                src={avatar?.url ?? image}
                size="xl"
                className="size-20 text-2xl shadow-float ring-4 ring-surface"
              />
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                aria-label="Change avatar"
                disabled={locked}
                className="absolute -bottom-1 -right-1 flex size-8 items-center justify-center rounded-full border border-line bg-surface text-fg shadow-card transition-colors hover:bg-surface-2 disabled:opacity-50"
              >
                <Camera className="size-4" />
              </button>
            </div>
            <p className="min-w-0 truncate pb-1 font-semibold">u/{username}</p>
          </div>
        </div>
      </CommunityTheme>

      <input ref={avatarInput} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} onChange={pick("AVATAR", setAvatar)} />
      <input ref={bannerInput} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} onChange={pick("BANNER", setBanner)} />

      <div className="mt-3 space-y-3">
        {paused && <InlineAlert>{paused}</InlineAlert>}
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <div className="flex flex-wrap justify-end gap-2">
          {dirty && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setAvatar(null);
                setBanner(null);
                setError(null);
              }}
            >
              Discard
            </Button>
          )}
          <Button type="button" size="sm" disabled={!dirty || locked} onClick={save}>
            {busy ? <Loader2 className="animate-spin" /> : null}
            {STEP_LABEL[step]}
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}

/* ── Display name ────────────────────────────────────────────────────────── */

function DisplayNameCard({ name, username }: { name: string | null; username: string }) {
  const router = useRouter();
  const { update } = useSession();
  const [value, setValue] = useState(name ?? "");
  const [saved, setSaved] = useState(name ?? "");
  const [error, setError] = useFormError("Your name wasn't saved.");
  const [isPending, send] = useSend();
  const changed = value.trim() !== saved;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!changed) return;
    const formData = new FormData(e.currentTarget);
    send(async () => {
      const result = await callAction(() => updateProfileAction(formData));
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setSaved(value.trim());
      setValue(value.trim());
      toast.fromResult(result);
      await update({});
      router.refresh();
    });
  }

  return (
    <SectionCard icon={<UserRound />} title="Display name" description="Shown on your profile page, above your username.">
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field
          id="name"
          label="Display name"
          optional
          count={value.length}
          max={SETTINGS_LIMITS.nameMax}
          error={error ?? undefined}
          hint="Leave it empty to show just your username."
        >
          <Input
            id="name"
            name="name"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={SETTINGS_LIMITS.nameMax}
            placeholder="Your name"
            autoComplete="name"
            disabled={isPending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "name-error" : undefined}
          />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 text-fg-muted">
            <Link href={`/u/${username}`}>
              View profile <ExternalLink />
            </Link>
          </Button>
          <Button type="submit" size="sm" disabled={!changed || isPending}>
            {isPending ? <Loader2 className="animate-spin" /> : null}
            Save
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

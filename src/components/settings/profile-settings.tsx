"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Camera, ExternalLink, ImagePlus, Loader2, Lock, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Cover } from "@/components/ui/cover";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/ui/section-card";
import { toast } from "@/components/ui/toast";
import { CommunityTheme } from "@/components/community/community-theme";
import { ReadOnlyRow } from "@/components/settings/read-only-row";
import { updateProfileAction } from "@/actions/settings";
import type { AccountSettings } from "@/lib/services/settings";
import { SETTINGS_LIMITS } from "@/lib/validations/settings";
import { formatMonthYear } from "@/lib/format";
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
            <span suppressHydrationWarning>{formatMonthYear(settings.createdAt)}</span>
          </ReadOnlyRow>
          <ReadOnlyRow label="Karma">
            {formatKarma(settings.postKarma + settings.commentKarma)}
            <span className="ml-1.5 font-normal text-fg-subtle">
              ({formatKarma(settings.postKarma)} post · {formatKarma(settings.commentKarma)} comment)
            </span>
          </ReadOnlyRow>
        </dl>
      </SectionCard>
    </>
  );
}

/* ── Avatar + banner (preview only until uploads land) ───────────────────── */

const ACCEPT = SETTINGS_LIMITS.imageTypes.join(",");
const MAX_MB = SETTINGS_LIMITS.imageMaxBytes / (1024 * 1024);

function checkImage(file: File): string | null {
  if (!(SETTINGS_LIMITS.imageTypes as readonly string[]).includes(file.type)) return "Pick a JPG or PNG image.";
  if (file.size > SETTINGS_LIMITS.imageMaxBytes) return `That image is over ${MAX_MB} MB.`;
  return null;
}

/** Local object-URL preview of a picked file, revoked when replaced or unmounted. */
function useImagePreview() {
  const [url, setUrl] = useState<string | null>(null);
  React.useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return [url, (file: File | null) => setUrl(file ? URL.createObjectURL(file) : null)] as const;
}

function ImagesCard({ username, image, banner }: { username: string; image: string | null; banner: string | null }) {
  const [avatarPreview, setAvatarPreview] = useImagePreview();
  const [bannerPreview, setBannerPreview] = useImagePreview();
  const [error, setError] = useState<string | null>(null);
  const avatarInput = React.useRef<HTMLInputElement>(null);
  const bannerInput = React.useRef<HTMLInputElement>(null);
  const dirty = avatarPreview !== null || bannerPreview !== null;

  function pick(set: (file: File | null) => void) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = ""; // allow re-picking the same file
      if (!file) return;
      const problem = checkImage(file);
      setError(problem);
      if (!problem) set(file);
    };
  }

  return (
    <SectionCard
      icon={<ImagePlus />}
      title="Avatar & banner"
      description={`JPG or PNG, up to ${MAX_MB} MB each.`}
      action={<Chip tone="warning">Preview only</Chip>}
    >
      <CommunityTheme name={username} color={null}>
        <div className="overflow-hidden rounded-card border border-line">
          <div className="group relative">
            <Cover src={bannerPreview ?? banner} className="h-28 sm:h-36" />
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="absolute right-2 top-2 bg-surface/90 backdrop-blur"
              onClick={() => bannerInput.current?.click()}
            >
              <ImagePlus /> Change banner
            </Button>
          </div>
          <div className="flex items-end gap-3 px-4 pb-4">
            <div className="relative -mt-9">
              <Avatar
                name={username}
                src={avatarPreview ?? image}
                size="xl"
                className="size-20 text-2xl shadow-float ring-4 ring-surface"
              />
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                aria-label="Change avatar"
                className="absolute -bottom-1 -right-1 flex size-8 items-center justify-center rounded-full border border-line bg-surface text-fg shadow-card transition-colors hover:bg-surface-2"
              >
                <Camera className="size-4" />
              </button>
            </div>
            <p className="min-w-0 truncate pb-1 font-semibold">u/{username}</p>
          </div>
        </div>
      </CommunityTheme>

      <input ref={avatarInput} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} onChange={pick(setAvatarPreview)} />
      <input ref={bannerInput} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} onChange={pick(setBannerPreview)} />

      <div className="mt-3 space-y-3">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        {dirty && (
          <InlineAlert tone="info">
            Uploading isn&apos;t live yet, so this is just a preview and won&apos;t be saved.
          </InlineAlert>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {dirty && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setAvatarPreview(null);
                setBannerPreview(null);
                setError(null);
              }}
            >
              Discard
            </Button>
          )}
          <Button type="button" size="sm" disabled title="Uploads are coming soon">
            Save images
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
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const changed = value.trim() !== saved;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!changed) return;
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await updateProfileAction(formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setSaved(value.trim());
      setValue(value.trim());
      toast.fromResult(result);
      await update();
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

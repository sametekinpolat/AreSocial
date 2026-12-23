import { z } from "zod";
import type { MediaPurpose } from "./validations/media";

/**
 * Runtime switches for uploads (#331). Global moderators turn photo and video
 * uploads on, off or into maintenance on /moderation/uploads; the server
 * enforces it when it hands out upload tickets, and web and app read it from
 * `GET /api/v1/config` to show the right notice. Nothing here is fixed at
 * build time, so installed APKs follow a change too.
 */

/** `photos` covers post photos, avatars and banners: they share the image worker. */
export const UPLOAD_KINDS = ["photos", "video"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

export const UPLOAD_SWITCH_STATES = ["on", "maintenance", "off"] as const;
export type UploadSwitchState = (typeof UPLOAD_SWITCH_STATES)[number];

export type UploadSwitch = {
  state: UploadSwitchState;
  /** The moderator's note, shown with the notice. */
  message: string | null;
};

export type UploadSwitches = Record<UploadKind, UploadSwitch>;

/** Used until a moderator changes a switch, and by clients before the server answers. */
export const DEFAULT_UPLOAD_SWITCHES: UploadSwitches = {
  photos: { state: "on", message: null },
  video: { state: "off", message: null },
};

export const UPLOAD_SWITCH_MESSAGE_MAX = 200;

/** What a moderator sends to change one switch. A blank message is stored as none. */
export const UploadSwitchInputSchema = z.object({
  kind: z.enum(UPLOAD_KINDS),
  state: z.enum(UPLOAD_SWITCH_STATES),
  message: z
    .string()
    .trim()
    .max(UPLOAD_SWITCH_MESSAGE_MAX, `Keep the message under ${UPLOAD_SWITCH_MESSAGE_MAX} characters.`)
    .nullish()
    .transform((m) => m || null),
});
export type UploadSwitchInput = z.input<typeof UploadSwitchInputSchema>;

export const UPLOAD_KIND_LABEL: Record<UploadKind, string> = { photos: "Photos", video: "Video" };

export function uploadKindFor(purpose: MediaPurpose): UploadKind {
  return purpose === "POST_VIDEO" ? "video" : "photos";
}

export function uploadsAllowed(switches: UploadSwitches, kind: UploadKind): boolean {
  return switches[kind].state === "on";
}

/**
 * Why `kind` can't be uploaded right now, for a notice next to the picker and
 * the server's refusal; `null` while it's on.
 */
export function uploadNotice(switches: UploadSwitches, kind: UploadKind): string | null {
  const { state, message } = switches[kind];
  if (state === "on") return null;
  let text: string;
  if (state === "maintenance") {
    const other: UploadKind = kind === "photos" ? "video" : "photos";
    text = `${kind === "photos" ? "Photo" : "Video"} uploads are paused for maintenance.`;
    if (uploadsAllowed(switches, other)) text += other === "photos" ? " Photos still work." : " Video still works.";
  } else {
    text = kind === "video" ? "Video posts are coming soon." : "Photo uploads aren't available right now.";
  }
  return message ? `${text} ${message}` : text;
}

/** Short tag on the picker button: "Paused", "Soon" (video off) or "Unavailable" (photos off). */
export function uploadBadge(switches: UploadSwitches, kind: UploadKind): string | undefined {
  const { state } = switches[kind];
  if (state === "on") return undefined;
  if (state === "maintenance") return "Paused";
  return kind === "video" ? "Soon" : "Unavailable";
}

import { ModActionType, UploadKind as DbUploadKind, UploadSwitchState as DbUploadSwitchState } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { isGlobalModerator } from "@/lib/services/moderation";
import { fail, guard, invalid, ok, type ServiceFail, type ServiceResult } from "@/lib/services/result";
import type { MediaPurpose } from "@aresocial/shared/validations/media";
import {
  DEFAULT_UPLOAD_SWITCHES,
  UPLOAD_KINDS,
  UPLOAD_KIND_LABEL,
  UploadSwitchInputSchema,
  uploadKindFor,
  uploadNotice,
  type UploadKind,
  type UploadSwitch,
  type UploadSwitchState,
  type UploadSwitches,
} from "@aresocial/shared/upload-switches";

/*
 * Upload switches (#331): global moderators turn photo and video uploads on,
 * off or into maintenance without a new build. The server enforces them when
 * it hands out upload tickets (media.ts); uploads that already have a ticket
 * may finish. Every change is logged in ModLog with communityId null.
 *
 * Read straight from the database: two rows by primary key, so no cache, and
 * a change applies to the very next ticket.
 */

const TO_DB_KIND: Record<UploadKind, DbUploadKind> = { photos: DbUploadKind.PHOTOS, video: DbUploadKind.VIDEO };
const FROM_DB_KIND: Record<DbUploadKind, UploadKind> = { PHOTOS: "photos", VIDEO: "video" };
const TO_DB_STATE: Record<UploadSwitchState, DbUploadSwitchState> = {
  on: DbUploadSwitchState.ON,
  maintenance: DbUploadSwitchState.MAINTENANCE,
  off: DbUploadSwitchState.OFF,
};
const FROM_DB_STATE: Record<DbUploadSwitchState, UploadSwitchState> = { ON: "on", MAINTENANCE: "maintenance", OFF: "off" };

/**
 * Kinds whose posts aren't built yet: they can't be turned on, and an On that
 * is already stored counts as Off (#445). Only the server knows this, so
 * installed apps follow once a kind is taken out of the list.
 */
const NOT_BUILT: readonly UploadKind[] = ["video"]; // until #101

const FORBIDDEN = () => fail("FORBIDDEN", "Only global moderators can change upload switches.");

/** A stored switch as everyone sees it. */
function fromRow(row: { kind: DbUploadKind; state: DbUploadSwitchState; message: string | null }): UploadSwitch {
  const state = FROM_DB_STATE[row.state];
  if (state === "on" && NOT_BUILT.includes(FROM_DB_KIND[row.kind])) return { state: "off", message: null };
  return { state, message: row.message };
}

/** Every switch, with the default for any a moderator hasn't changed yet. */
export async function getUploadSwitches(): Promise<UploadSwitches> {
  const rows = await prisma.uploadSwitch.findMany({ select: { kind: true, state: true, message: true } });
  const switches: UploadSwitches = { ...DEFAULT_UPLOAD_SWITCHES };
  for (const row of rows) switches[FROM_DB_KIND[row.kind]] = fromRow(row);
  return switches;
}

/** The refusal for a ticket of this purpose while its switch isn't on; `null` when uploads are allowed. */
export async function uploadSwitchRefusal(purpose: MediaPurpose): Promise<ServiceFail | null> {
  const switches = await getUploadSwitches();
  const notice = uploadNotice(switches, uploadKindFor(purpose));
  return notice ? fail("UNAVAILABLE", notice) : null;
}

export type UploadSwitchDetail = UploadSwitch & {
  kind: UploadKind;
  /** `false` while posts of this kind aren't built yet: it can't be turned on (#445). */
  built: boolean;
  /** When and by whom it was last changed; `null` while it still has its default. */
  updatedAt: Date | null;
  updatedBy: { name: string | null; username: string | null } | null;
};

/** The switches with who changed them last, for /moderation/uploads. Global moderators only. */
export async function getUploadSwitchDetails(moderatorId: string): Promise<ServiceResult<UploadSwitchDetail[]>> {
  if (!(await isGlobalModerator(moderatorId))) return FORBIDDEN();
  const rows = await prisma.uploadSwitch.findMany({
    select: { kind: true, state: true, message: true, updatedAt: true, updatedBy: { select: { name: true, username: true } } },
  });
  const details = UPLOAD_KINDS.map((kind): UploadSwitchDetail => {
    const built = !NOT_BUILT.includes(kind);
    const row = rows.find((r) => FROM_DB_KIND[r.kind] === kind);
    if (!row) return { kind, built, ...DEFAULT_UPLOAD_SWITCHES[kind], updatedAt: null, updatedBy: null };
    return { kind, built, ...fromRow(row), updatedAt: row.updatedAt, updatedBy: row.updatedBy };
  });
  return ok("Upload switches.", details);
}

/** Turns one kind of upload on, off or into maintenance. Global moderators only; logged in ModLog. */
export async function setUploadSwitch(moderatorId: string, input: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(moderatorId))) return FORBIDDEN();
  const parsed = UploadSwitchInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "The upload switch is not valid.");
  const { kind, state } = parsed.data;
  if (state === "on" && NOT_BUILT.includes(kind)) {
    return fail("INVALID", `${UPLOAD_KIND_LABEL[kind]} posts aren't ready yet, so ${UPLOAD_KIND_LABEL[kind].toLowerCase()} can't be turned on.`);
  }
  // A note only means something while uploads are paused or off.
  const message = state === "on" ? null : parsed.data.message;

  return guard("setUploadSwitch", "The upload switch could not be changed.", () =>
    prisma.$transaction(async (tx) => {
      const before = await tx.uploadSwitch.findUnique({ where: { kind: TO_DB_KIND[kind] }, select: { state: true } });
      const from = before ? FROM_DB_STATE[before.state] : DEFAULT_UPLOAD_SWITCHES[kind].state;
      const data = { state: TO_DB_STATE[state], message, updatedById: moderatorId };
      await tx.uploadSwitch.upsert({ where: { kind: TO_DB_KIND[kind] }, create: { kind: TO_DB_KIND[kind], ...data }, update: data });
      await tx.modLog.create({
        data: {
          communityId: null,
          moderatorId,
          action: ModActionType.UPDATE_UPLOAD_SWITCH,
          details: { kind, from, to: state, message },
        },
      });
      return ok(`${kind === "photos" ? "Photo" : "Video"} uploads are now ${state === "on" ? "on" : state === "off" ? "off" : "in maintenance"}.`);
    })
  );
}

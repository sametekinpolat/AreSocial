"use server";

import { revalidatePath } from "next/cache";
import { ReadAllQuerySchema } from "@aresocial/shared/validations/api";
import {
  getNotificationPage,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationPage,
  type SerializedNotification,
} from "@/lib/services/notifications";
import { requireViewer } from "@/lib/viewer";

export type { NotificationPage, SerializedNotification };

/** Null when the session has ended, so an open list isn't taken for an empty one (#380). */
export async function getNotificationsAction(): Promise<NotificationPage | null> {
  const session = await requireViewer("You must be logged in.");
  if (session.refused) return null;
  return getNotificationPage(session.user.id);
}

export async function markReadAction(id: string): Promise<void> {
  const session = await requireViewer("You must be logged in.");
  if (session.refused) return;
  await markNotificationRead(session.user.id, id);
  revalidatePath("/", "layout");
}

/** `upTo`: the `createdAt` of the newest notification shown; newer ones stay unread (#380). */
export async function markAllReadAction(upTo: string): Promise<void> {
  const session = await requireViewer("You must be logged in.");
  if (session.refused) return;
  const parsed = ReadAllQuerySchema.required().safeParse({ upTo });
  if (!parsed.success) return;
  await markAllNotificationsRead(session.user.id, parsed.data.upTo);
  revalidatePath("/", "layout");
}

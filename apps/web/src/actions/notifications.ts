"use server";

import { revalidatePath } from "next/cache";
import { APP_UPDATED_MESSAGE } from "@aresocial/shared/request-errors";
import { NotificationsQuerySchema, ReadAllQuerySchema, type NotificationsQuery } from "@aresocial/shared/validations/api";
import { fail, type ServiceResult } from "@/lib/services/result";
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
export async function getNotificationsAction(query: NotificationsQuery = {}): Promise<ServiceResult<NotificationPage> | null> {
  const session = await requireViewer("You must be logged in.");
  if (session.refused) return null;
  const parsed = NotificationsQuerySchema.safeParse(query);
  if (!parsed.success) return fail("INVALID", APP_UPDATED_MESSAGE);
  return getNotificationPage(session.user.id, parsed.data);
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

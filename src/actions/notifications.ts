"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type SerializedNotification,
} from "@/lib/services/notifications";

export type { SerializedNotification };

export async function getNotificationsAction(): Promise<SerializedNotification[]> {
  const session = await auth();
  if (!session?.user?.id) return [];
  return listNotifications(session.user.id);
}

export async function markReadAction(id: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  await markNotificationRead(session.user.id, id);
  revalidatePath("/", "layout");
}

export async function markAllReadAction(): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  await markAllNotificationsRead(session.user.id);
  revalidatePath("/", "layout");
}

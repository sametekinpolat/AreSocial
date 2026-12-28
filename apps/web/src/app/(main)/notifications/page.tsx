import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { NOTIFICATION_FILTERS, type NotificationFilter } from "@aresocial/shared/validations/api";
import { loginHref } from "@/lib/auth-redirect";
import { getNotificationsAction } from "@/actions/notifications";
import { NotificationsClient } from "@/components/notifications/notifications-client";
import { countUnreadNotifications } from "@/lib/services/notifications";

export const dynamic = "force-dynamic";

/** "(3) Notifications · AreSocial" while some are unread. */
export async function generateMetadata(): Promise<Metadata> {
  const session = await auth();
  const unread = session?.user?.id ? await countUnreadNotifications(session.user.id) : 0;
  return { title: unread > 0 ? `(${unread}) Notifications` : "Notifications" };
}

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string | string[] }> }) {
  const { filter: asked } = await searchParams;
  const filter: NotificationFilter = NOTIFICATION_FILTERS.find((f) => f === asked) ?? "all";
  const notifications = await getNotificationsAction({ filter });
  if (!notifications) redirect(loginHref(filter === "all" ? "/notifications" : `/notifications?filter=${filter}`));
  if (!notifications.ok) throw new Error(notifications.error);

  return <NotificationsClient filter={filter} notifications={notifications.data} />;
}

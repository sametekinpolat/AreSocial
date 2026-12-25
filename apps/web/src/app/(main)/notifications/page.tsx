import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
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

export default async function NotificationsPage() {
  const notifications = await getNotificationsAction();
  if (!notifications) redirect(loginHref("/notifications"));

  return <NotificationsClient notifications={notifications} />;
}

import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { getUserCommunities } from "@/lib/services/communities";
import { countUnreadNotifications } from "@/lib/services/notifications";

/** How many joined communities the sidebar lists. */
const SIDEBAR_COMMUNITIES = 15;

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const userId = session?.user?.id;

  const [communities, unreadNotifications] = userId
    ? await Promise.all([
        getUserCommunities(userId, SIDEBAR_COMMUNITIES),
        countUnreadNotifications(userId),
      ])
    : [[], 0];

  return (
    <AppShell
      userCommunities={communities.map(({ name }) => ({ name }))}
      unreadNotifications={unreadNotifications}
    >
      {children}
    </AppShell>
  );
}

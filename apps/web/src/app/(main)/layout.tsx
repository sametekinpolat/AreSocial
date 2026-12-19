import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { getStaffBadge } from "@/lib/queries/badges";
import { getUserCommunities } from "@/lib/services/communities";
import { countUnreadNotifications } from "@/lib/services/notifications";
import { getThemePreference } from "@/lib/services/settings";
import { ThemePreferenceSync } from "@/components/settings/theme-preference-sync";

/** How many joined communities the sidebar lists. */
const SIDEBAR_COMMUNITIES = 15;

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const userId = session?.user?.id;

  const [communities, unreadNotifications, theme, accountBadge] = userId
    ? await Promise.all([
        getUserCommunities(userId, SIDEBAR_COMMUNITIES),
        countUnreadNotifications(userId),
        getThemePreference(userId),
        getStaffBadge(userId),
      ])
    : [[], 0, null, null];

  return (
    <AppShell
      userCommunities={communities.map(({ name }) => ({ name }))}
      unreadNotifications={unreadNotifications}
      accountBadge={accountBadge}
    >
      {userId && <ThemePreferenceSync userId={userId} saved={theme} />}
      {children}
    </AppShell>
  );
}

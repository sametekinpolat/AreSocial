import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { accountGate, GATE_PAGES } from "@/lib/account-gate";
import { AppShell } from "@/components/app-shell";
import { ServerClock } from "@/components/viewer-clock";
import { RealtimeProvider } from "@/components/realtime-provider";
import { ServerSession } from "@/components/session-provider";
import { readDated } from "@/lib/dated";
import { hasGlobalModeratorRole } from "@/lib/moderation/global-moderator";
import { getStaffBadge } from "@/lib/queries/badges";
import { getUserCommunities } from "@/lib/services/communities";
import { countUnreadNotifications } from "@/lib/services/notifications";
import { countUnreadConversations } from "@/lib/services/messages";
import { getThemePreference } from "@/lib/services/settings";
import { ThemePreferenceSync } from "@/components/settings/theme-preference-sync";

/** How many joined communities the sidebar lists. */
const SIDEBAR_COMMUNITIES = 15;

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { value: session, asOf } = await readDated(() => auth());
  // The proxy's rule once more, on the server (#469).
  const gate = session?.user && accountGate(session.user);
  if (gate) redirect(GATE_PAGES[gate]);
  const userId = session?.user?.id;

  const [communities, notifications, messages, theme, accountBadge, isGlobalModerator] = userId
    ? await Promise.all([
        getUserCommunities(userId, SIDEBAR_COMMUNITIES),
        countUnreadNotifications(userId),
        countUnreadConversations(userId),
        getThemePreference(userId),
        getStaffBadge(userId),
        hasGlobalModeratorRole(userId),
      ])
    : [[], 0, 0, null, null, false];

  return (
    <ServerSession session={session}>
      {/* One live connection for the whole site (#340): unread counts and new messages. */}
      <RealtimeProvider initial={{ messages, notifications }} enabled={!!userId}>
        <AppShell userCommunities={communities.map(({ name }) => ({ name }))} accountBadge={accountBadge} isGlobalModerator={isGlobalModerator}>
          {userId && <ThemePreferenceSync userId={userId} saved={theme} />}
          <ServerClock now={asOf}>{children}</ServerClock>
        </AppShell>
      </RealtimeProvider>
    </ServerSession>
  );
}

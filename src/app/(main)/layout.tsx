import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  let userCommunities: { name: string }[] = [];
  let unreadNotifications = 0;

  if (session?.user?.id) {
    const [memberships, unread] = await Promise.all([
      prisma.communityMember.findMany({
        where: { userId: session.user.id, community: { isUserProfile: false } },
        include: { community: { select: { name: true } } },
        orderBy: { joinedAt: "desc" },
        take: 15,
      }),
      prisma.notification.count({
        where: { userId: session.user.id, isRead: false },
      }),
    ]);

    userCommunities = memberships.map((m) => ({ name: m.community.name }));
    unreadNotifications = unread;
  }

  return (
    <AppShell
      userCommunities={userCommunities}
      unreadNotifications={unreadNotifications}
    >
      {children}
    </AppShell>
  );
}

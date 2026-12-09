import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { ChevronRight, Flag, Shield } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { formatCount } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function GlobalModerationPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // Only global moderators can access this page
  const globalMod = await prisma.globalModerator.findUnique({
    where: { userId: session.user.id },
    select: { userId: true },
  });
  if (!globalMod) redirect("/");

  // Fetch communities the global mod needs to oversee — all of them
  const communities = await prisma.community.findMany({
    where: { isUserProfile: false },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      status: true,
      _count: {
        select: {
          reports: { where: { status: "PENDING" } },
          members: true,
        },
      },
    },
  });

  communities.sort((a, b) => b._count.reports - a._count.reports);
  const withReports = communities.filter((c) => c._count.reports > 0).length;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:py-8">
      <header className="mb-5 flex items-center gap-3">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-spectrum text-white shadow-float">
          <Shield className="size-7" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">Platform moderation</h1>
          <p className="text-sm text-fg-muted">
            {communities.length} communities · {withReports} need attention
          </p>
        </div>
      </header>

      {communities.length === 0 ? (
        <EmptyState icon={<Shield />} title="No communities yet" />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
          {communities.map((c) => (
            <li key={c.id}>
              <Link
                href={`/communities/${c.name}/moderation`}
                className="flex items-center gap-3 p-3 transition-colors hover:bg-surface-2 sm:p-4"
              >
                <CommunityAvatar name={c.name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate font-semibold">
                    c/{c.name}
                    {c.status === "CLOSED" && <Chip tone="danger">Closed</Chip>}
                  </p>
                  <p className="text-xs text-fg-subtle">
                    {formatCount(c._count.members)} member{c._count.members !== 1 ? "s" : ""}
                  </p>
                </div>
                {c._count.reports > 0 && (
                  <Chip tone="danger">
                    <Flag /> {c._count.reports}
                  </Chip>
                )}
                <ChevronRight className="size-5 shrink-0 text-fg-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

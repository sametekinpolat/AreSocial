import type { Metadata } from "next";
import Link from "next/link";
import { Archive, Award, ChevronRight, Flag, Shield, Upload, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { formatCount } from "@/lib/format";
import { getPlatformModerationOverview } from "@/lib/services/moderation";
import { getDeletedCommunities } from "@/lib/services/deleted-communities";
import { getPlatformReports } from "@/lib/services/reports";
import { countReportQueue } from "@/lib/moderation/report-queue";
import { globalModeratorPage } from "@/lib/moderation/page-access";
import { COMMUNITY_RESTORE_DAYS } from "@aresocial/shared/communities";
import { TwoFactorPrompt } from "@/components/moderation/two-factor-prompt";
import { DeletedCommunities } from "@/components/moderation/deleted-communities";
import { PlatformReports } from "@/components/moderation/platform-reports";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Mod tools" };

export default async function GlobalModerationPage() {
  const { userId, ready } = await globalModeratorPage("/moderation");
  if (!ready) return <TwoFactorPrompt />;

  const [communities, deletedCommunities, platformReports, reportCounts] = await Promise.all([
    getPlatformModerationOverview(userId),
    getDeletedCommunities(userId),
    getPlatformReports(userId),
    countReportQueue(null, userId),
  ]);
  const withReports = communities.filter((c) => c.pendingReports > 0).length;
  const deleted = deletedCommunities.ok ? deletedCommunities.data : [];
  const reports = platformReports.ok ? platformReports.data : [];
  const pendingSiteWide = reportCounts.PENDING;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:py-8">
      <header className="mb-5 flex flex-wrap items-center gap-3">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-spectrum text-white shadow-float">
          <Shield className="size-7" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">Platform moderation</h1>
          <p className="text-sm text-fg-muted">
            {pendingSiteWide} site-wide report{pendingSiteWide !== 1 ? "s" : ""} · {withReports} communit
            {withReports !== 1 ? "ies" : "y"} with open reports
          </p>
        </div>
        {/* Below the title on narrow screens, beside it from sm up. */}
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Button asChild variant="outline" size="sm">
            <Link href="/moderation/accounts">
              <UserRound /> Accounts
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/moderation/badges">
              <Award /> Badges
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/moderation/evidence">
              <Archive /> Evidence
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/moderation/uploads">
              <Upload /> Uploads
            </Link>
          </Button>
        </div>
      </header>

      <section aria-labelledby="site-wide-reports" className="mb-8 space-y-3">
        <div>
          <h2 id="site-wide-reports" className="font-display text-lg font-semibold">
            Site-wide reports
          </h2>
          <p className="text-sm text-fg-muted">
            Harassment, hate, personal information and AreSocial&apos;s other rules, from every community and profile.
            Communities decide separately; their decision doesn&apos;t close a report here.
          </p>
        </div>
        <PlatformReports reports={reports} counts={reportCounts} />
      </section>

      <h2 className="mb-3 font-display text-lg font-semibold">Communities</h2>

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
                    {formatCount(c.memberCount)} member{c.memberCount !== 1 ? "s" : ""}
                  </p>
                </div>
                {c.pendingReports > 0 && (
                  <Chip tone="danger">
                    <Flag /> {c.pendingReports}
                  </Chip>
                )}
                <ChevronRight className="size-5 shrink-0 text-fg-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {deleted.length > 0 && (
        <section aria-labelledby="deleted-communities" className="mt-8 space-y-3">
          <div>
            <h2 id="deleted-communities" className="font-display text-lg font-semibold">
              Deleted communities
            </h2>
            <p className="text-sm text-fg-muted">
              Hidden from everyone else. You can restore one for {COMMUNITY_RESTORE_DAYS} days after it was deleted.
            </p>
          </div>
          <DeletedCommunities communities={deleted} />
        </section>
      )}
    </div>
  );
}

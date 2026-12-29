import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth-redirect";
import { getCommunityMeta } from "@/lib/services/communities";
import { getModerationContext } from "@/lib/moderation/permissions";
import { getCommunityReports, getModeratedCommunity, getModerationPanel } from "@/lib/services/moderation";
import { ProtectAccountPrompt } from "@/components/auth/protect-account-prompt";
import { ModerationPanel } from "@/components/moderation/panel";

export const dynamic = "force-dynamic";

type Params = Promise<{ name: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const community = await getCommunityMeta((await params).name);
  return community ? { title: `Mod tools · c/${community.name}` } : {};
}

export default async function CommunityModerationPage({ params }: { params: Params }) {
  const { name } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(loginHref(`/communities/${name}/moderation`));

  const community = await getModeratedCommunity(name, session.user.id);
  if (!community) notFound();

  const ctx = await getModerationContext(session.user.id, community.id);
  if (!ctx.hasAnyAccess) redirect(`/communities/${name}`);

  const [panel, reports] = await Promise.all([
    getModerationPanel(community.id, ctx),
    getCommunityReports(session.user.id, community.id, { status: "PENDING" }),
  ]);
  // The role ended since the check above.
  if (!reports.ok) redirect(`/communities/${name}`);

  return (
    <ModerationPanel
      community={{ ...community, status: community.status as string }}
      ctx={ctx}
      {...panel}
      reports={reports.data}
      notice={<ProtectAccountPrompt userId={session.user.id} />}
    />
  );
}

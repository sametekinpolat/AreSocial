import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth-redirect";
import { RulesSettingsClient } from "@/components/communities/rules-settings-client";
import { getCommunityMeta, getRulesSettings } from "@/lib/services/communities";
import { getManagedFlairs } from "@/lib/services/flairs";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Params = Promise<{ name: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const community = await getCommunityMeta((await params).name);
  return community ? { title: `Community settings · c/${community.name}` } : {};
}

export default async function CommunitySettingsPage({
  params,
}: {
  params: Params;
}) {
  const { name } = await params;

  const session = await auth();
  if (!session?.user?.id) redirect(loginHref(`/communities/${name}/settings`));

  const result = await getRulesSettings(session.user.id, name);
  if (!result.ok) {
    if (result.code === "NOT_FOUND") notFound();
    redirect(`/communities/${name}`);
  }

  const { community, rules } = result.data;
  const [flairs, settings] = await Promise.all([
    getManagedFlairs(community.id),
    prisma.community.findUniqueOrThrow({ where: { id: community.id }, select: { flairRequired: true, isUserProfile: true } }),
  ]);

  return (
    <RulesSettingsClient
      community={community}
      rules={rules}
      // Profiles have no flairs (#320).
      flairs={settings.isUserProfile ? null : { flairs, required: settings.flairRequired }}
    />
  );
}

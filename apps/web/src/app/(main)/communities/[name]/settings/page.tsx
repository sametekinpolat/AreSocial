import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { RulesSettingsClient } from "@/components/communities/rules-settings-client";
import { getCommunityMeta, getRulesSettings } from "@/lib/services/communities";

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
  if (!session?.user?.id) redirect("/login");

  const result = await getRulesSettings(session.user.id, name);
  if (!result.ok) {
    if (result.code === "NOT_FOUND") notFound();
    redirect(`/communities/${name}`);
  }

  return <RulesSettingsClient community={result.data.community} rules={result.data.rules} />;
}

import type { Metadata } from "next";
import { globalModeratorPage } from "@/lib/moderation/page-access";
import { TwoFactorPrompt } from "@/components/moderation/two-factor-prompt";
import { listBadges } from "@/lib/services/badges";
import { BadgesScreen } from "@/components/badges/badges-screen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Badges" };

/** Badge definitions and assignments (#138). Global moderators only. */
export default async function BadgesPage() {
  const { userId, ready } = await globalModeratorPage("/moderation/badges");
  if (!ready) return <TwoFactorPrompt />;

  const badges = await listBadges(userId);
  return <BadgesScreen badges={badges.ok ? badges.data : []} />;
}

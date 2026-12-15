import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isGlobalModerator } from "@/lib/services/moderation";
import { listBadges } from "@/lib/services/badges";
import { BadgesScreen } from "@/components/badges/badges-screen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Badges" };

/** Badge definitions and assignments (#138). Global moderators only. */
export default async function BadgesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!(await isGlobalModerator(session.user.id))) redirect("/");

  const badges = await listBadges(session.user.id);
  return <BadgesScreen badges={badges.ok ? badges.data : []} />;
}

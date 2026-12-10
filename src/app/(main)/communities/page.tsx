import { auth } from "@/auth";
import { CommunitiesPageClient } from "@/components/communities/communities-page-client";
import { listCommunities } from "@/lib/services/communities";

export const dynamic = "force-dynamic";

export const metadata = { title: "Communities" };

export default async function CommunitiesPage() {
  const session = await auth();
  const { communities, joinedIds } = await listCommunities(session?.user?.id ?? null);

  return <CommunitiesPageClient communities={communities} joinedIds={joinedIds} />;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { datedPage } from "@/lib/dated";
import { loginHref } from "@/lib/auth-redirect";
import { getSavedCommentsPage, getSavedPostsPage } from "@/lib/services/saved";
import { SavedPageClient } from "@/components/saved/saved-page-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Saved" };

/** Your saved posts and comments (#108). Private: only ever your own. */
export default async function SavedPage() {
  const session = await auth();
  if (!session?.user?.id) redirect(loginHref("/saved"));

  const empty = { items: [], nextCursor: null };
  const [posts, comments] = await Promise.all([
    datedPage(() => getSavedPostsPage(session.user.id)),
    datedPage(() => getSavedCommentsPage(session.user.id)),
  ]);

  return (
    <SavedPageClient posts={posts.ok ? posts.data : empty} comments={comments.ok ? comments.data : empty} />
  );
}

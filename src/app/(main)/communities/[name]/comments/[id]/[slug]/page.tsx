import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { PostPageClient } from "@/components/post/post-page-client";
import { getPost } from "@/lib/services/posts";
import { getPostComments } from "@/lib/services/comments";
import { getCommunitySummary } from "@/lib/services/communities";
import { getViewerHandle } from "@/lib/services/users";

export const dynamic = "force-dynamic";

type Params = Promise<{ name: string; id: string; slug: string }>;

// `name` and `slug` are only in the URL for readability; `id` is the lookup key.
// Cached so metadata and the page share one query per request.
const findPost = cache(getPost);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const session = await auth();
  const post = await findPost(id, session?.user?.id ?? null);
  return post ? { title: `${post.title} · c/${post.communityName}` } : {};
}

export default async function PostPage({ params }: { params: Params }) {
  const { id } = await params;
  const session = await auth();
  const viewerId = session?.user?.id ?? null;

  const post = await findPost(id, viewerId);
  if (!post) notFound();

  const [summary, comments, viewerHandle] = await Promise.all([
    getCommunitySummary(post.communityName, viewerId),
    getPostComments(post.id, viewerId),
    getViewerHandle(viewerId),
  ]);
  if (!summary) notFound();

  return (
    <PostPageClient
      post={post}
      comments={comments}
      community={summary.community}
      isMember={summary.viewerIsMember}
      currentUserId={viewerId}
      viewerHandle={viewerHandle}
    />
  );
}

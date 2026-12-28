import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { PostPageClient } from "@/components/post/post-page-client";
import { BlockedNotice } from "@/components/blocks/blocked-notice";
import { getBlockedPostAuthor, getPost } from "@/lib/services/posts";
import { getCommentThread, getPostComments } from "@/lib/services/comments";
import { dated, datedPage, readDated } from "@/lib/dated";
import { postPath } from "@/lib/utils";
import { linkedCommentId } from "@aresocial/shared/validations/api";
import { getCommunitySummary } from "@/lib/services/communities";
import { getViewerHandle } from "@/lib/services/users";

export const dynamic = "force-dynamic";

type Params = Promise<{ name: string; id: string; slug: string }>;
/** `comment`: the comment a link asks for (#419). */
type SearchParams = Promise<{ comment?: string | string[] }>;

// `name` and `slug` are only in the URL for readability; `id` is the lookup key.
// Cached so metadata and the page share one query per request.
const findPost = cache(async (id: string, viewerId: string | null) => {
  const { value: post, asOf } = await readDated(() => getPost(id, viewerId));
  return post && { ...post, asOf };
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const session = await auth();
  const post = await findPost(id, session?.user?.id ?? null);
  if (!post) return { title: "Post not found" };
  return {
    title: `${post.title} · c/${post.communityName}`,
    // Links to its comments are the same page (#419).
    alternates: { canonical: postPath(post.communityName, post.id, post.title) },
  };
}

/** The conversation around the linked comment; `null` when the comment is missing or on another post. */
async function findThread(commentId: string, postId: string, viewerId: string | null) {
  const { value: thread, asOf } = await readDated(() => getCommentThread(commentId, viewerId));
  if (!thread.ok || thread.data.postId !== postId) return null;
  return { path: thread.data.path, items: dated(thread.data.items, asOf) };
}

export default async function PostPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { id } = await params;
  const commentId = linkedCommentId((await searchParams).comment);
  const session = await auth();
  const viewerId = session?.user?.id ?? null;

  const post = await findPost(id, viewerId);
  if (!post) {
    // The post exists but its author is blocked: say so rather than 404.
    const blockedAuthor = await getBlockedPostAuthor(id, viewerId);
    if (!blockedAuthor) notFound();
    return (
      <div className="mx-auto w-full max-w-[720px] px-3 py-10 md:px-6">
        <BlockedNotice
          userId={blockedAuthor.id}
          handle={blockedAuthor.handle}
          title={`This post is by u/${blockedAuthor.handle}, who you blocked`}
          description="Unblock them to see this post and their other content again."
        />
      </div>
    );
  }

  const [summary, page, viewerHandle, thread] = await Promise.all([
    getCommunitySummary(post.communityName, viewerId),
    datedPage(() => getPostComments(post.id, viewerId)),
    getViewerHandle(viewerId),
    commentId ? findThread(commentId, post.id, viewerId) : null,
  ]);
  if (!summary) notFound();
  const comments = page.ok ? page.data : { items: [], nextCursor: null };

  return (
    <PostPageClient
      // Another linked comment starts with a clean list.
      key={commentId}
      post={post}
      comments={comments}
      thread={thread}
      linkMissing={!!commentId && !thread}
      community={summary.community}
      isMember={summary.viewerIsMember}
      isBanned={summary.viewerIsBanned}
      isOwner={summary.viewerIsOwner}
      currentUserId={viewerId}
      viewerHandle={viewerHandle}
    />
  );
}

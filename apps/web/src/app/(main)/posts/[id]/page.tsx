import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { linkedCommentId } from "@aresocial/shared/validations/api";
import { commentPath, postPath } from "@/lib/utils";
import { getPostLocation } from "@/lib/services/posts";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ comment?: string | string[] }>;

// Only seen when the post doesn't exist; otherwise this route redirects.
export const metadata: Metadata = { title: "Post not found" };

/**
 * Legacy route — permanently redirects to the SEO-friendly canonical URL:
 * /communities/[name]/comments/[id]/[slug], with the linked comment (#419).
 */
export default async function PostRedirectPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { id } = await params;
  const commentId = linkedCommentId((await searchParams).comment);

  const post = await getPostLocation(id);
  if (!post) notFound();

  const at = [post.community.name, post.id, post.title] as const;
  redirect(commentId ? commentPath(...at, commentId) : postPath(...at));
}

import { notFound, redirect } from "next/navigation";
import { postPath } from "@/lib/utils";
import { getPostLocation } from "@/lib/services/posts";

type Params = Promise<{ id: string }>;

/**
 * Legacy route — permanently redirects to the SEO-friendly canonical URL:
 * /communities/[name]/comments/[id]/[slug]
 */
export default async function PostRedirectPage({ params }: { params: Params }) {
  const { id } = await params;

  const post = await getPostLocation(id);
  if (!post) notFound();

  redirect(postPath(post.community.name, post.id, post.title));
}

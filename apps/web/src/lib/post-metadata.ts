import type { Metadata } from "next";
import { postPath } from "@aresocial/shared/format";
import { postExcerpt, type PostCardData, type PostMedia, type PostPhoto } from "@aresocial/shared/posts";

/** Longest description in a post's link preview, in characters. */
const DESCRIPTION_LENGTH = 200;
/** Wide enough for the large preview card. Chat apps skip files that are too heavy. */
const IMAGE_WIDTH = 1200;

/**
 * A post's title, canonical address and link preview (#485). Chat apps keep
 * previews after a post changes or goes away, so everything that must not be
 * shown outside AreSocial is decided here: only text without its spoilers
 * (`excerpt`, never `body`), and the community but not the author.
 */
export function postMetadata(post: Pick<PostCardData, "id" | "title" | "excerpt" | "communityName" | "media">): Metadata {
  const title = `${post.title} · c/${post.communityName}`;
  const description = postExcerpt(post.excerpt, DESCRIPTION_LENGTH) || `A post in c/${post.communityName} on AreSocial`;
  const image = previewImage(post.media);
  const images = image && [image];
  return {
    title,
    description,
    // Links to its comments are the same page (#419).
    alternates: { canonical: postPath(post.communityName, post.id, post.title) },
    openGraph: { type: "article", siteName: "AreSocial", title, description, images },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images },
  };
}

/** The first photo, or the image of the post's link. `media` already leaves out link previews a moderator hid. */
function previewImage(media: PostMedia | null): { url: string; alt?: string } | undefined {
  if (media?.kind === "photos" && media.photos.length > 0) {
    const [photo] = media.photos;
    return { url: photoFile(photo), alt: photo.alt ?? undefined };
  }
  if (media?.kind === "link" && media.preview?.imageUrl) return { url: media.preview.imageUrl };
}

/** The smallest stored file that fills a preview card ("url 640w, url 1280w"), or the photo's main file. */
function photoFile(photo: PostPhoto): string {
  const files = (photo.srcSet ?? "").split(", ").map((file) => file.split(" "));
  return files.find(([, width]) => Number.parseInt(width, 10) >= IMAGE_WIDTH)?.[0] ?? photo.url;
}

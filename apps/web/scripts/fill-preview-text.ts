/**
 * Fills in `previewText` for posts and comments written before it existed
 * (#418): `pnpm preview-text:fill`. Run it once after the version with the
 * `20270118090000_preview_text` migration is live, and again after a rollback
 * to an older version. Until then those previews show only "[spoiler]".
 * Safe to run again.
 */
import { fillPreviewTexts } from "@/lib/preview-text";
import { prisma } from "@/lib/prisma";

const { posts, comments } = await fillPreviewTexts();
console.log(`Preview texts updated: ${posts} posts, ${comments} comments.`);
await prisma.$disconnect();

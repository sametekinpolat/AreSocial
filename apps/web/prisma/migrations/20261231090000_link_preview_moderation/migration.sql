-- Link preview moderation (#104): a moderator can hide one post's preview,
-- and a global moderator can remove a preview's image from every post.

ALTER TYPE "MediaPurpose" ADD VALUE 'LINK_PREVIEW';

ALTER TYPE "ModActionType" ADD VALUE 'HIDE_LINK_PREVIEW';
ALTER TYPE "ModActionType" ADD VALUE 'SHOW_LINK_PREVIEW';
ALTER TYPE "ModActionType" ADD VALUE 'REMOVE_LINK_PREVIEW_IMAGE';

ALTER TABLE "LinkPreview" ADD COLUMN "imageRemovedAt" TIMESTAMP(3),
ADD COLUMN "imageRemovedById" UUID;

ALTER TABLE "Post" ADD COLUMN "linkPreviewHiddenByMod" BOOLEAN NOT NULL DEFAULT false;

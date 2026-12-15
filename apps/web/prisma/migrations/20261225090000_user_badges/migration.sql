-- User badges (#138): definitions, holders and revoked staff addresses.
-- CreateEnum
CREATE TYPE "BadgeCategory" AS ENUM ('UNIVERSITY_STAFF', 'PLATFORM_TEAM');

-- CreateEnum
CREATE TYPE "BadgeSource" AS ENUM ('SELF_VERIFIED', 'MANUAL');

-- AlterEnum
ALTER TYPE "ModActionType" ADD VALUE 'CREATE_BADGE';
ALTER TYPE "ModActionType" ADD VALUE 'UPDATE_BADGE';
ALTER TYPE "ModActionType" ADD VALUE 'DELETE_BADGE';
ALTER TYPE "ModActionType" ADD VALUE 'ASSIGN_BADGE';
ALTER TYPE "ModActionType" ADD VALUE 'REVOKE_BADGE';

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'BADGE_REVOKED';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "badgeId" UUID,
ADD COLUMN     "note" TEXT;

-- CreateTable
CREATE TABLE "Badge" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "category" "BadgeCategory" NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Badge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserBadge" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "badgeId" UUID NOT NULL,
    "source" "BadgeSource" NOT NULL,
    "grantedById" UUID,
    "verifiedEmail" TEXT,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserBadge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RevokedStaffEmail" (
    "email" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedById" UUID,

    CONSTRAINT "RevokedStaffEmail_pkey" PRIMARY KEY ("email")
);

-- CreateIndex
CREATE UNIQUE INDEX "Badge_slug_key" ON "Badge"("slug");

-- CreateIndex
CREATE INDEX "Badge_category_sortOrder_idx" ON "Badge"("category", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "UserBadge_verifiedEmail_key" ON "UserBadge"("verifiedEmail");

-- CreateIndex
CREATE INDEX "UserBadge_badgeId_idx" ON "UserBadge"("badgeId");

-- CreateIndex
CREATE UNIQUE INDEX "UserBadge_userId_badgeId_key" ON "UserBadge"("userId", "badgeId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "Badge"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "Badge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- System badges: can be edited and retired from /moderation/badges, never deleted.
INSERT INTO "Badge" ("id", "slug", "name", "description", "icon", "color", "category", "isSystem", "sortOrder") VALUES
  (gen_random_uuid(), 'professor', 'Professor', 'Verified university staff: professor.', 'graduation-cap', 'tint', 'UNIVERSITY_STAFF', true, 10),
  (gen_random_uuid(), 'associate-professor', 'Associate Professor', 'Verified university staff: associate professor.', 'graduation-cap', 'tint', 'UNIVERSITY_STAFF', true, 20),
  (gen_random_uuid(), 'assistant-professor', 'Assistant Professor', 'Verified university staff: assistant professor.', 'graduation-cap', 'tint', 'UNIVERSITY_STAFF', true, 30),
  (gen_random_uuid(), 'lecturer', 'Lecturer', 'Verified university staff: lecturer.', 'book-open', 'tint', 'UNIVERSITY_STAFF', true, 40),
  (gen_random_uuid(), 'research-assistant', 'Research Assistant', 'Verified university staff: research assistant.', 'flask', 'tint', 'UNIVERSITY_STAFF', true, 50),
  (gen_random_uuid(), 'administrative-staff', 'Administrative Staff', 'Verified university staff: administrative staff.', 'briefcase', 'tint', 'UNIVERSITY_STAFF', true, 60),
  (gen_random_uuid(), 'aresocial-team', 'AreSocial Team', 'Part of the team that builds and runs AreSocial.', 'sparkles', 'event', 'PLATFORM_TEAM', true, 10);

-- Runtime switches for photo and video uploads (#331).
-- AlterEnum
ALTER TYPE "ModActionType" ADD VALUE 'UPDATE_UPLOAD_SWITCH';

-- CreateEnum
CREATE TYPE "UploadKind" AS ENUM ('PHOTOS', 'VIDEO');

-- CreateEnum
CREATE TYPE "UploadSwitchState" AS ENUM ('ON', 'MAINTENANCE', 'OFF');

-- CreateTable
CREATE TABLE "UploadSwitch" (
    "kind" "UploadKind" NOT NULL,
    "state" "UploadSwitchState" NOT NULL,
    "message" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" UUID,

    CONSTRAINT "UploadSwitch_pkey" PRIMARY KEY ("kind")
);

-- AddForeignKey
ALTER TABLE "UploadSwitch" ADD CONSTRAINT "UploadSwitch_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

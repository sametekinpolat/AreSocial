-- Policy agreement at sign-up and the platform-update emails choice (#308).
-- CreateEnum
CREATE TYPE "PolicyKind" AS ENUM ('TERMS', 'PRIVACY');

-- AlterTable
ALTER TABLE "UserPreference" ADD COLUMN     "platformUpdateEmails" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PolicyAcceptance" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "policy" "PolicyKind" NOT NULL,
    "version" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PolicyAcceptance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PreferenceChange" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PreferenceChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PolicyAcceptance_userId_policy_acceptedAt_idx" ON "PolicyAcceptance"("userId", "policy", "acceptedAt");

-- CreateIndex
CREATE INDEX "PreferenceChange_userId_key_changedAt_idx" ON "PreferenceChange"("userId", "key", "changedAt");

-- AddForeignKey
ALTER TABLE "PolicyAcceptance" ADD CONSTRAINT "PolicyAcceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreferenceChange" ADD CONSTRAINT "PreferenceChange_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


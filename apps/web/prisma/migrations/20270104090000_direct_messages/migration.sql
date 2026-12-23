-- Direct messages (#59): conversations replace the unused DirectMessage table.

-- CreateEnum
CREATE TYPE "WhoCanMessage" AS ENUM ('EVERYONE', 'COMMUNITIES', 'STAFF_AND_MODERATORS', 'MESSAGED_ONLY');

-- AlterEnum
ALTER TYPE "ModActionType" ADD VALUE 'REMOVE_MESSAGE';

-- AlterEnum
ALTER TYPE "EvidenceAction" ADD VALUE 'VIEW_MESSAGES';

-- AlterEnum
ALTER TYPE "OriginAction" ADD VALUE 'MESSAGE_SEND';

-- AlterTable
ALTER TABLE "UserPreference" ADD COLUMN     "whoCanMessage" "WhoCanMessage" NOT NULL DEFAULT 'EVERYONE';

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "messageId" UUID;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "conversationId" UUID;

-- CreateTable
CREATE TABLE "Conversation" (
    "id" UUID NOT NULL,
    "pairKey" TEXT,
    "startedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConversationParticipant" (
    "conversationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastReadAt" TIMESTAMP(3),

    CONSTRAINT "ConversationParticipant_pkey" PRIMARY KEY ("conversationId","userId")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "body" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),
    "removedAt" TIMESTAMP(3),
    "removedById" UUID,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_pairKey_key" ON "Conversation"("pairKey");

-- CreateIndex
CREATE INDEX "Conversation_startedById_createdAt_idx" ON "Conversation"("startedById", "createdAt");

-- CreateIndex
CREATE INDEX "ConversationParticipant_userId_idx" ON "ConversationParticipant"("userId");

-- CreateIndex
CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Message_senderId_createdAt_idx" ON "Message"("senderId", "createdAt");

-- CreateIndex
CREATE INDEX "Report_messageId_idx" ON "Report"("messageId");

-- CreateIndex
CREATE INDEX "Notification_conversationId_userId_idx" ON "Notification"("conversationId", "userId");

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationParticipant" ADD CONSTRAINT "ConversationParticipant_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationParticipant" ADD CONSTRAINT "ConversationParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_removedById_fkey" FOREIGN KEY ("removedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Move any existing DirectMessage rows: one conversation per pair.
INSERT INTO "Conversation" ("id", "pairKey", "createdAt", "lastMessageAt")
SELECT gen_random_uuid(), LEAST(d."senderId", d."receiverId")::text || ':' || GREATEST(d."senderId", d."receiverId")::text, MIN(d."sentAt"), MAX(d."sentAt")
FROM "DirectMessage" d
WHERE d."senderId" <> d."receiverId"
GROUP BY 2;

INSERT INTO "ConversationParticipant" ("conversationId", "userId", "joinedAt", "lastReadAt")
SELECT c."id", u.id, c."createdAt",
       (SELECT MAX(d."sentAt") FROM "DirectMessage" d
        WHERE d."receiverId" = u.id AND d."isRead" AND LEAST(d."senderId", d."receiverId")::text || ':' || GREATEST(d."senderId", d."receiverId")::text = c."pairKey")
FROM "Conversation" c
CROSS JOIN LATERAL (VALUES (split_part(c."pairKey", ':', 1)::uuid), (split_part(c."pairKey", ':', 2)::uuid)) AS u(id);

-- Deleted by the sender: hidden from both, like a message deleted now.
INSERT INTO "Message" ("id", "conversationId", "senderId", "body", "createdAt", "deletedAt")
SELECT d."id", c."id", d."senderId", d."content", d."sentAt", CASE WHEN d."deletedBySender" THEN d."sentAt" END
FROM "DirectMessage" d
JOIN "Conversation" c ON c."pairKey" = LEAST(d."senderId", d."receiverId")::text || ':' || GREATEST(d."senderId", d."receiverId")::text;

DROP TABLE "DirectMessage";

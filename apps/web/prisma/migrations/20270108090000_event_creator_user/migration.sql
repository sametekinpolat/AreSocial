-- Events belong to the account that created them, not to its moderator role
-- (#398). The old key kept a moderator from being removed, and an account from
-- being deleted, once they had created an event. No data changes: every
-- creator with a moderator row has a user row.

-- DropForeignKey
ALTER TABLE "Event" DROP CONSTRAINT "Event_creatorId_communityId_fkey";

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

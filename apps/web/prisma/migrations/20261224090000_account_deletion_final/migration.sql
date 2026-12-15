-- Account deletion, final step (#144).
ALTER TABLE "User" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "DeletedAccount" ADD COLUMN "reservesUsername" BOOLEAN NOT NULL DEFAULT false;

-- University-only membership (#274): the address that proved membership,
-- separate from the contact address in "email".
ALTER TABLE "User" ADD COLUMN "universityEmail" CITEXT,
ADD COLUMN "universityEmailVerifiedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "User_universityEmail_key" ON "User"("universityEmail");

-- Kept by the final account deletion, so the address can't open a new account.
ALTER TABLE "DeletedAccount" ADD COLUMN "universityEmail" CITEXT;

CREATE INDEX "DeletedAccount_universityEmail_idx" ON "DeletedAccount"("universityEmail");

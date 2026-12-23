-- #417: emails match in any case, like usernames and university addresses
-- (#140, #274), so a plain comparison is enough and uses the index.

-- One account per email, ignoring case. Two accounts whose emails differ only
-- in capitals need a decision by hand, so stop before changing anything. Only
-- the count is shown: the unique index's own error would print the address,
-- and deploy logs are public. The lock keeps the answer true until the end.
DO $$
DECLARE
  clashes integer;
BEGIN
  LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE;
  SELECT count(*) INTO clashes
  FROM (SELECT 1 FROM "User" WHERE "email" IS NOT NULL GROUP BY lower("email") HAVING count(*) > 1) AS c;
  IF clashes > 0 THEN
    RAISE EXCEPTION '% email(s) belong to more than one account when capitals are ignored. Nothing was changed. Give those accounts different emails, mark this migration as rolled back (prisma migrate resolve), then deploy again.', clashes;
  END IF;
END $$;

ALTER TABLE "User" ALTER COLUMN "email" SET DATA TYPE CITEXT;

ALTER TABLE "DeletedAccount" ALTER COLUMN "username" SET DATA TYPE CITEXT,
ALTER COLUMN "email" SET DATA TYPE CITEXT;

-- Not unique: a deleted account's email can sign up again.
CREATE INDEX "DeletedAccount_username_idx" ON "DeletedAccount"("username");
CREATE INDEX "DeletedAccount_email_idx" ON "DeletedAccount"("email");

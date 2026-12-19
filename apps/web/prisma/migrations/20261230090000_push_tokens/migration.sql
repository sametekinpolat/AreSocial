-- Push notifications (#273): one Expo push token per signed-in phone.

-- CreateTable
CREATE TABLE "PushToken" (
    "id" UUID NOT NULL,
    "mobileSessionId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "mutedTypes" "NotificationType"[] DEFAULT ARRAY[]::"NotificationType"[],
    "lastPushedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PushToken_mobileSessionId_key" ON "PushToken"("mobileSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "PushToken_token_key" ON "PushToken"("token");

-- AddForeignKey
ALTER TABLE "PushToken" ADD CONSTRAINT "PushToken_mobileSessionId_fkey" FOREIGN KEY ("mobileSessionId") REFERENCES "MobileSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ended sessions keep their row (#266), so the foreign key alone never
-- removes their token. Every path that ends a session sets "revokedAt";
-- this trigger deletes the token then, whichever service did it.
CREATE OR REPLACE FUNCTION push_token_session_ended() RETURNS trigger AS $$
BEGIN
  DELETE FROM "PushToken" WHERE "mobileSessionId" = NEW."id";
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER push_token_session_ended_trigger
AFTER UPDATE OF "revokedAt" ON "MobileSession"
FOR EACH ROW WHEN (OLD."revokedAt" IS NULL AND NEW."revokedAt" IS NOT NULL)
EXECUTE FUNCTION push_token_session_ended();

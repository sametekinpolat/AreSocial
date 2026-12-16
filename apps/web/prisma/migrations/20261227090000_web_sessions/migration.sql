-- #266: web sign-ins get a session row like phones, with where they came from.

-- One enum for how any session ended.
ALTER TYPE "MobileSessionEnd" RENAME TO "SessionEnd";

-- Where a phone signed in from, and where its last address is.
ALTER TABLE "MobileSession"
  ADD COLUMN "signInIp" TEXT,
  ADD COLUMN "city" TEXT,
  ADD COLUMN "country" TEXT,
  ADD COLUMN "network" TEXT;

-- Existing rows: the last known address is the best guess for the first one.
UPDATE "MobileSession" SET "signInIp" = "lastIp";

CREATE INDEX "MobileSession_revokedAt_idx" ON "MobileSession"("revokedAt");

CREATE TABLE "WebSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "signInIp" TEXT,
    "lastIp" TEXT,
    "city" TEXT,
    "country" TEXT,
    "network" TEXT,
    "userAgent" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revokedReason" "SessionEnd",

    CONSTRAINT "WebSession_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WebSession_userId_revokedAt_idx" ON "WebSession"("userId", "revokedAt");
CREATE INDEX "WebSession_revokedAt_idx" ON "WebSession"("revokedAt");

ALTER TABLE "WebSession" ADD CONSTRAINT "WebSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- #267: where posts, comments and other actions came from, for legal requests.

ALTER TYPE "EvidenceAction" ADD VALUE 'RECORD_LOOKUP';
ALTER TYPE "EvidenceAction" ADD VALUE 'RECORD_EXPORT';

CREATE TYPE "OriginAction" AS ENUM ('SIGN_UP', 'POST_CREATE', 'POST_EDIT', 'COMMENT_CREATE', 'COMMENT_EDIT', 'MEDIA_UPLOAD', 'COMMUNITY_CREATE', 'REPORT_CREATE', 'INVITE_SEND');
CREATE TYPE "OriginClient" AS ENUM ('WEB', 'MOBILE', 'SYSTEM');
CREATE TYPE "LegalHoldKind" AS ENUM ('USER', 'POST', 'COMMENT');

CREATE TABLE "ContentOrigin" (
    "id" UUID NOT NULL,
    "action" "OriginAction" NOT NULL,
    "targetId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "client" "OriginClient" NOT NULL,
    "webSessionId" UUID,
    "mobileSessionId" UUID,
    "ip" TEXT,
    "port" INTEGER,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentOrigin_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ContentOrigin_userId_createdAt_idx" ON "ContentOrigin"("userId", "createdAt");
CREATE INDEX "ContentOrigin_targetId_idx" ON "ContentOrigin"("targetId");
CREATE INDEX "ContentOrigin_createdAt_idx" ON "ContentOrigin"("createdAt");

-- Append-only: rows are written once and only ever deleted by the retention job.
CREATE OR REPLACE FUNCTION content_origin_no_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'ContentOrigin rows cannot be changed';
END;
$$;

CREATE TRIGGER content_origin_no_update
  BEFORE UPDATE ON "ContentOrigin"
  FOR EACH ROW EXECUTE FUNCTION content_origin_no_update();

CREATE TABLE "LegalHold" (
    "id" UUID NOT NULL,
    "kind" "LegalHoldKind" NOT NULL,
    "targetId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "setById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMP(3),
    "releasedById" UUID,

    CONSTRAINT "LegalHold_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LegalHold_targetId_releasedAt_idx" ON "LegalHold"("targetId", "releasedAt");

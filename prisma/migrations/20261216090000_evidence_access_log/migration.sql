-- Evidence access log (#103): every look at and change to evidence, kept
-- forever. The app can only add rows; the trigger below rejects changing or
-- removing them, whoever asks. No foreign keys, so nothing cascades into it.

CREATE TYPE "EvidenceAction" AS ENUM ('SEARCH', 'VIEW_FILE', 'VIEW_REMOVED_MEDIA', 'LEGAL_HOLD', 'LEGAL_HOLD_RELEASE', 'BLOCK_FILE', 'UNBLOCK_FILE');

CREATE TABLE "EvidenceAccessLog" (
    "id" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "actorUsername" TEXT,
    "action" "EvidenceAction" NOT NULL,
    "evidenceId" UUID,
    "sha256" TEXT,
    "targetUserId" UUID,
    "targetPostId" UUID,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidenceAccessLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EvidenceAccessLog_createdAt_idx" ON "EvidenceAccessLog"("createdAt");
CREATE INDEX "EvidenceAccessLog_actorId_createdAt_idx" ON "EvidenceAccessLog"("actorId", "createdAt");
CREATE INDEX "EvidenceAccessLog_evidenceId_idx" ON "EvidenceAccessLog"("evidenceId");

CREATE OR REPLACE FUNCTION evidence_access_log_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'EvidenceAccessLog is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER evidence_access_log_no_change
  BEFORE UPDATE OR DELETE ON "EvidenceAccessLog"
  FOR EACH ROW EXECUTE FUNCTION evidence_access_log_append_only();

CREATE TRIGGER evidence_access_log_no_truncate
  BEFORE TRUNCATE ON "EvidenceAccessLog"
  FOR EACH STATEMENT EXECUTE FUNCTION evidence_access_log_append_only();

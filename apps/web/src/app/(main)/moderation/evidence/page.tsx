import type { Metadata } from "next";
import { globalModeratorPage } from "@/lib/moderation/page-access";
import { TwoFactorPrompt } from "@/components/moderation/two-factor-prompt";
import { getEvidenceLog, listBlockedFiles } from "@/lib/services/evidence";
import { listLegalHolds } from "@/lib/services/legal-records";
import { EvidenceScreen } from "@/components/moderation/evidence/evidence-screen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Evidence" };

/** Deleted media kept as evidence, blocked files and the access log (#103). Global moderators only. */
export default async function EvidencePage() {
  const { userId, ready } = await globalModeratorPage("/moderation/evidence");
  if (!ready) return <TwoFactorPrompt />;

  const [blocked, log, holds] = await Promise.all([
    listBlockedFiles(userId),
    getEvidenceLog(userId),
    listLegalHolds(userId),
  ]);
  return (
    <EvidenceScreen
      blocked={blocked.ok ? blocked.data : []}
      holds={holds.ok ? holds.data : []}
      log={log.ok ? log.data : { entries: [], nextCursor: null, actors: [] }}
      loadError={!blocked.ok ? blocked.error : !log.ok ? log.error : null}
    />
  );
}

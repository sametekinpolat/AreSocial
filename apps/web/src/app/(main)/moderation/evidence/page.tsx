import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isGlobalModerator } from "@/lib/services/moderation";
import { getEvidenceLog, listBlockedFiles } from "@/lib/services/evidence";
import { listLegalHolds } from "@/lib/services/legal-records";
import { EvidenceScreen } from "@/components/moderation/evidence/evidence-screen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Evidence" };

/** Deleted media kept as evidence, blocked files and the access log (#103). Global moderators only. */
export default async function EvidencePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!(await isGlobalModerator(session.user.id))) redirect("/");

  const [blocked, log, holds] = await Promise.all([
    listBlockedFiles(session.user.id),
    getEvidenceLog(session.user.id),
    listLegalHolds(session.user.id),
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

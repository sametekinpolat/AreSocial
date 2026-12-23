"use client";

import { useCallback, useState } from "react";
import { Ban, FileClock, ScrollText, Search } from "lucide-react";
import { getEvidenceLogAction, listBlockedFilesAction } from "@/actions/evidence";
import { InlineAlert } from "@/components/ui/inline-alert";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { callAction } from "@/lib/call-action";
import type { BlockedFile, EvidenceLogPage } from "@/lib/services/evidence";
import type { ActiveLegalHold } from "@/lib/services/legal-records";
import { ActivityRecords } from "./activity-records";
import { AccessLog, type LogFilter } from "./access-log";
import { BlockedFiles } from "./blocked-files";
import { EvidenceSearch, type EvidenceSearchResult } from "./evidence-search";

/**
 * Global moderators' evidence screen (#103): find deleted media, open it,
 * put it on legal hold or block the file; manage blocked files; read the
 * access log of all of it. The log is refreshed after every step, since
 * every step adds to it.
 */
export function EvidenceScreen({
  blocked: initialBlocked,
  holds = [],
  log: initialLog,
  loadError,
  search,
}: {
  blocked: BlockedFile[];
  /** Activity-record legal holds (#267). */
  holds?: ActiveLegalHold[];
  log: EvidenceLogPage;
  loadError: string | null;
  /** Results to start with (the styleguide preview); the page starts empty. */
  search?: EvidenceSearchResult;
}) {
  const [blocked, setBlocked] = useState(initialBlocked);
  const [log, setLog] = useState(initialLog);
  const [filter, setFilter] = useState<LogFilter>({});

  const loadLog = useCallback(async (next: LogFilter) => {
    const result = await callAction(() => getEvidenceLogAction(next));
    if (result.ok) {
      setFilter(next);
      setLog(result.data);
    }
    return result;
  }, []);

  const refresh = useCallback(
    async ({ blockedList = false } = {}) => {
      await Promise.all([
        loadLog(filter),
        blockedList &&
          callAction(() => listBlockedFilesAction()).then((r) => {
            if (r.ok) setBlocked(r.data);
          }),
      ]);
    },
    [filter, loadLog]
  );

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 px-4 py-5 sm:py-8">
      <PageHeader
        back={{ href: "/moderation", label: "Platform moderation" }}
        title="Evidence"
        description="Deleted photos kept for legal requests. Every search, every file opened and every change is recorded in the access log below."
      />

      {loadError && <InlineAlert tone="danger">{loadError}</InlineAlert>}

      <SectionCard
        icon={<Search />}
        title="Find evidence"
        description="Search by username, email, post link, file hash or id. Deleted accounts are found too."
      >
        <EvidenceSearch onChanged={refresh} initial={search} />
      </SectionCard>

      <SectionCard
        icon={<FileClock />}
        title="Activity records"
        description="Where each sign-up, post, comment, upload, report, invite and new community came from: IP, port, app and time. For legal requests only."
      >
        <ActivityRecords holds={holds} onChanged={() => refresh()} />
      </SectionCard>

      <SectionCard
        icon={<Ban />}
        iconTone="danger"
        title="Blocked files"
        description="These files can't be uploaded again. Copies hidden by a block stay hidden after it's lifted."
      >
        <BlockedFiles files={blocked} onChanged={() => refresh({ blockedList: true })} />
      </SectionCard>

      <SectionCard
        icon={<ScrollText />}
        title="Access log"
        description="Kept forever. Nobody can change or delete an entry, global moderators included."
      >
        <AccessLog page={log} filter={filter} onFilter={loadLog} onMore={setLog} />
      </SectionCard>
    </div>
  );
}

import type { ReactNode } from "react";
import { View } from "react-native";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { Flag } from "lucide-react-native";
import type { ModerationReport, ModerationReportCounts, ModerationReportStatus, Page, PlatformReport } from "@aresocial/shared/api";
import { REPORT_STATUSES } from "@aresocial/shared/validations/api";
import { Button, Card, Chip, EmptyState, InlineAlert, Skeleton, Text } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { Filters } from "./mod-parts";
import { ReportSummary } from "./report-summary";

export const STATUS_LABEL: Record<ModerationReportStatus, string> = { PENDING: "Pending", RESOLVED: "Resolved", DISMISSED: "Dismissed" };

type Reports<T> = UseInfiniteQueryResult<InfiniteData<Page<T> & { counts: ModerationReportCounts }>>;

/** A queue of reports, a community's (#410) or the site-wide one (#464): filters, empty and loading states and "Load more". */
export function ReportQueue<T>({
  status,
  onStatusChange,
  query,
  pending,
  emptyHint,
  renderReport,
}: {
  status: ModerationReportStatus;
  onStatusChange: (status: ModerationReportStatus) => void;
  /** The reports with `status`. */
  query: Reports<T>;
  /** The pending ones: their counts show while another status loads. */
  pending: Reports<T>;
  /** Under "All caught up". */
  emptyHint: string;
  renderReport: (report: T) => ReactNode;
}) {
  const counts = (query.data ?? pending.data)?.pages.at(-1)?.counts;
  const shown = query.data?.pages.flatMap((page) => page.items);
  return (
    <View className="gap-3">
      <Filters
        label="Filter reports"
        value={status}
        onChange={onStatusChange}
        options={REPORT_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s], count: counts?.[s] }))}
      />
      {!shown ? (
        query.isPending && (
          <View accessibilityLabel="Loading reports" className="gap-3">
            <Skeleton className="h-24 w-full rounded-card" />
            <Skeleton className="h-24 w-full rounded-card" />
          </View>
        )
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Flag}
          title={status === "PENDING" ? "All caught up" : `No ${STATUS_LABEL[status].toLowerCase()} reports`}
          description={status === "PENDING" ? emptyHint : undefined}
        />
      ) : (
        shown.map(renderReport)
      )}
      {status === "PENDING" && !!counts?.aboutYou && (
        <Text variant="small" className="text-center">
          {counts.aboutYou} about you, handled by others
        </Text>
      )}
      {query.isError && <InlineAlert tone="danger">{errorMessage(query.error)}</InlineAlert>}
      {query.isError && !shown ? (
        <Button variant="soft" onPress={() => void query.refetch()}>
          Try again
        </Button>
      ) : (
        query.hasNextPage && (
          <Button variant="soft" loading={query.isFetchingNextPage} onPress={() => void query.fetchNextPage()}>
            Load more
          </Button>
        )
      )}
    </View>
  );
}

/** One report: what it's about, then its actions (`children`), or why there are none. */
export function ReportCard({
  report,
  status,
  chips,
  content,
  children,
}: {
  report: ModerationReport | PlatformReport;
  /** This queue's own decision. */
  status: ModerationReportStatus;
  chips?: ReactNode;
  /** Opens more of what was reported, whatever its status. */
  content?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="gap-2 p-4">
      <ReportSummary report={report} chips={chips} />
      {content}
      {status !== "PENDING" ? (
        <Chip tone={status === "RESOLVED" ? "success" : "neutral"} label={STATUS_LABEL[status]} className="self-start" />
      ) : report.aboutYou ? (
        <Chip tone="warning" label="About you · handled by others" className="self-start" />
      ) : (
        children
      )}
    </Card>
  );
}

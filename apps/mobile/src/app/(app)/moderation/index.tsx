import { useState } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { Check, Eye, Images, Trash2, X } from "lucide-react-native";
import type { ModerationReportStatus, PlatformReport } from "@aresocial/shared/api";
import { platformRemoval, TAKE_OVER_HINT } from "@aresocial/shared/moderation";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { HiddenPhotosSheet } from "@/components/moderation/hidden-photos-sheet";
import { RemovalSheet } from "@/components/moderation/mod-sheets";
import { ModToolsRefused } from "@/components/moderation/mod-tools-refused";
import { ReportCard, ReportQueue, STATUS_LABEL } from "@/components/moderation/report-queue";
import { ReportedMessagesSheet } from "@/components/moderation/reported-messages-sheet";
import { Button, Chip, Screen, Text } from "@/components/ui";
import { useDecidePlatformReport, useOpenReportedMessages, usePlatformReports } from "@/hooks/use-moderation";
import { useSheetError } from "@/hooks/use-sheet-error";
import { isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";

/**
 * Site-wide reports for global moderators (#464), the web's /moderation on a
 * phone. Accounts, badges, evidence, uploads and the list of communities are
 * only on the website. The server checks every permission.
 */
export default function PlatformModerationScreen() {
  const { status } = useSession();
  if (status !== "signed-in") return <SignInRequired />;
  return (
    <>
      <Stack.Screen options={{ title: "Mod tools" }} />
      <Screen>
        <SiteWideReports />
      </Screen>
    </>
  );
}

function SiteWideReports() {
  const [status, setStatus] = useState<ModerationReportStatus>("PENDING");
  const [removing, setRemoving] = useState<PlatformReport | null>(null);
  const [photosOf, setPhotosOf] = useState<{ community: string; postId: string } | null>(null);
  const reports = usePlatformReports(status);
  const pending = usePlatformReports("PENDING");
  // Closes when someone else handled it first, which takes it off the list.
  const removeOpen = removing !== null && !!reports.data?.pages.some((page) => page.items.some((r) => r.id === removing.id));
  const removeError = useSheetError(removeOpen);
  const decide = useDecidePlatformReport(removeError);
  const messages = useOpenReportedMessages();

  // Without access, or before anything has loaded, there is no queue to show around the error.
  const refused = [reports, pending].find((q) => isApiError(q.error, "FORBIDDEN"));
  const failed = refused ?? (pending.isError && !pending.data && !reports.data ? pending : null);
  if (failed) {
    return (
      <ModToolsRefused
        error={failed.error}
        onRetry={() => void failed.refetch()}
        title="Only global moderators can open this"
        description="Reports about a community are in that community's mod tools."
      />
    );
  }

  const takesOver = !!removing && platformRemoval(removing).takesOver;
  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text variant="title" accessibilityRole="header">
          Site-wide reports
        </Text>
        <Text variant="small">
          {"Harassment, hate, personal information and AreSocial's other rules, from every community and profile. Communities decide separately; their decision doesn't close a report here."}
        </Text>
      </View>
      <ReportQueue
        status={status}
        onStatusChange={setStatus}
        query={reports}
        pending={pending}
        emptyHint="Reports about AreSocial's own rules show up here."
        renderReport={(report) => {
          const { canRemove, takesOver } = platformRemoval(report);
          const { post, community } = report;
          return (
            <ReportCard
              key={report.id}
              report={report}
              status={report.platformStatus}
              chips={<CommunityChips report={report} />}
              content={
                report.message ? (
                  <Button size="sm" variant="soft" icon={Eye} className="self-start" onPress={() => messages.mutate(report.id)}>
                    Open messages
                  </Button>
                ) : (
                  // The post's page is gone with its community (#399).
                  post &&
                  community &&
                  post.photoCount > 0 && (
                    <Button
                      size="sm"
                      variant="soft"
                      icon={Images}
                      className="self-start"
                      onPress={() => setPhotosOf({ community: community.name, postId: post.id })}
                    >
                      {`View ${post.photoCount} ${post.photoCount === 1 ? "photo" : "photos"}`}
                    </Button>
                  )
                )
              }
            >
              <View className="flex-row flex-wrap gap-2">
                {canRemove && (
                  <Button size="sm" variant="danger" icon={Trash2} className="flex-1" disabled={decide.isPending} onPress={() => setRemoving(report)}>
                    {takesOver ? "Keep removed" : "Remove"}
                  </Button>
                )}
                <Button
                  size="sm"
                  icon={Check}
                  className="flex-1"
                  disabled={decide.isPending}
                  onPress={() => decide.mutate({ id: report.id, decision: "resolve" })}
                >
                  Resolve
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={X}
                  className="flex-1"
                  disabled={decide.isPending}
                  onPress={() => decide.mutate({ id: report.id, decision: "dismiss" })}
                >
                  Dismiss
                </Button>
              </View>
            </ReportCard>
          );
        }}
      />
      <RemovalSheet
        open={removeOpen}
        what={removing?.message ? "message" : removing?.comment ? "comment" : "post"}
        isEvent={!takesOver && removing?.post?.isEvent}
        note={takesOver ? TAKE_OVER_HINT : undefined}
        reasonRequired
        pending={decide.isPending}
        error={removeError.message}
        onClose={() => {
          removeError.clear();
          setRemoving(null);
        }}
        onConfirm={(reason) => removing && decide.mutate({ id: removing.id, decision: "remove", reason }, { onSuccess: () => setRemoving(null) })}
      />
      <ReportedMessagesSheet messages={messages} onClose={messages.reset} />
      <HiddenPhotosSheet name={photosOf?.community ?? ""} postId={photosOf?.postId ?? null} onClose={() => setPhotosOf(null)} />
    </View>
  );
}

/** What the community's moderators did, next to the site-wide decision, like the web's. */
function CommunityChips({ report }: { report: PlatformReport }) {
  if (!report.community) return <Chip tone="neutral" label="No community" />;
  return (
    <>
      <Chip
        tone={report.status === "DISMISSED" ? "warning" : "neutral"}
        label={`c/${report.community.name}: ${STATUS_LABEL[report.status].toLowerCase()}`}
      />
      {report.communityDeleted && <Chip tone="danger" label="Community deleted" />}
      {report.aboutModerator && <Chip tone="warning" label="About a moderator" />}
    </>
  );
}

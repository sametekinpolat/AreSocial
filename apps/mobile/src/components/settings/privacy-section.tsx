import { Linking, View } from "react-native";
import { router } from "expo-router";
import { Ban, ChevronRight, Download, FileArchive } from "lucide-react-native";
import type { DataExportResponse } from "@aresocial/shared/api";
import { formatShortDate } from "@aresocial/shared/format";
import { formatMb } from "@aresocial/shared/validations/media";
import { Button, Chip, InlineAlert, SectionCard, Skeleton, Text, useToast } from "@/components/ui";
import { useDataExport, useRequestDataExport } from "@/hooks/use-settings";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { ProfileVisibilityCard } from "./profile-visibility-card";
import { WhoCanMessageCard } from "./who-can-message-card";

/** Settings → Privacy (#269): who can message you (#341), profile visibility (#317), Download your data, and blocked people. */
export function PrivacySection() {
  return (
    <>
      <WhoCanMessageCard />
      <ProfileVisibilityCard />
      <DataExportCard />
      <SectionCard
        icon={Ban}
        title="Blocked users"
        description="You don't see posts or comments from people you block. They aren't told."
      >
        <View className="flex-row justify-end">
          <Button size="sm" variant="outline" icon={ChevronRight} onPress={() => router.push("/blocked")}>
            Blocked people
          </Button>
        </View>
      </SectionCard>
    </>
  );
}

const STATUS_CHIP = {
  PENDING: { tone: "warning", label: "Preparing" },
  READY: { tone: "success", label: "Ready" },
  EXPIRED: { tone: "neutral", label: "Expired" },
  FAILED: { tone: "danger", label: "Failed" },
} as const;

function DataExportCard() {
  const state = useDataExport();
  const chip = state.data?.latest && STATUS_CHIP[state.data.latest.status];
  return (
    <SectionCard
      icon={FileArchive}
      title="Download your data"
      description="Get a copy of everything AreSocial keeps about you: your profile, posts, comments, votes, communities, messages and photos, as a ZIP of JSON files."
      action={chip ? <Chip label={chip.label} tone={chip.tone} /> : undefined}
    >
      {state.data ? (
        <DataExportBody state={state.data} />
      ) : state.isPending ? (
        <Skeleton className="h-12 w-full rounded-card" />
      ) : (
        <InlineAlert tone="danger">{errorMessage(state.error)}</InlineAlert>
      )}
    </SectionCard>
  );
}

function DataExportBody({ state: { latest, nextRequestAt } }: { state: DataExportResponse }) {
  const request = useRequestDataExport();
  const toast = useToast();
  const preparing = latest?.status === "PENDING";

  async function download() {
    try {
      // A short-lived link: fetched only when tapped, then opened in the browser, which saves the ZIP.
      const { url } = await api.me.settings.dataExport.download();
      await Linking.openURL(url);
    } catch (e) {
      toast(errorMessage(e), "danger");
    }
  }

  return (
    <View className="gap-3">
      {preparing && (
        <InlineAlert tone="tint">{"We're preparing your data. We'll email you when it's ready; you can leave this screen."}</InlineAlert>
      )}
      {latest?.status === "READY" && latest.expiresAt && (
        <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-control bg-surface-2 px-3 py-2.5">
          <View className="shrink">
            <Text variant="label">
              {`Your data is ready${latest.sizeBytes !== null ? ` · ${formatMb(latest.sizeBytes)}` : ""}`}
            </Text>
            <Text variant="small">{`Available until ${formatShortDate(latest.expiresAt)}.`}</Text>
          </View>
          <Button size="sm" icon={Download} onPress={() => void download()}>
            Download
          </Button>
        </View>
      )}
      {latest?.status === "EXPIRED" && latest.expiresAt && (
        <Text variant="small">{`Your last copy expired on ${formatShortDate(latest.expiresAt)} and was deleted.`}</Text>
      )}
      {latest?.status === "FAILED" && <InlineAlert tone="danger" announce={false}>{latest.failureReason ?? "Preparing your data failed."}</InlineAlert>}
      {!preparing && (
        <View className="gap-2">
          <Button
            size="sm"
            variant={latest?.status === "READY" ? "outline" : "primary"}
            loading={request.isPending}
            disabled={request.isPending || nextRequestAt !== null}
            onPress={() =>
              request.mutate(undefined, { onSuccess: (r) => toast(r.message, "success"), onError: (e) => toast(errorMessage(e), "danger") })
            }
          >
            {latest?.status === "FAILED" ? "Try again" : latest ? "Request a new copy" : "Request my data"}
          </Button>
          {nextRequestAt && <Text variant="small">{`You can ask for a new copy after ${formatShortDate(nextRequestAt)}.`}</Text>}
        </View>
      )}
    </View>
  );
}

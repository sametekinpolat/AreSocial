"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileArchive, Loader2, ShieldBan, UserX } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Item, ItemList, ItemMeta } from "@/components/ui/item-list";
import { RelativeTime } from "@/components/ui/relative-time";
import { SectionCard } from "@/components/ui/section-card";
import { toast } from "@/components/ui/toast";
import { useBlock } from "@/hooks/use-block";
import { useSend } from "@/hooks/use-send";
import { requestDataExportAction } from "@/actions/settings";
import { callAction } from "@/lib/call-action";
import { formatShortDate, handleLabel } from "@/lib/format";
import { ViewerDate } from "@/components/viewer-clock";
import type { BlockedUser } from "@/lib/services/blocks";
import type { DataExportState } from "@/lib/services/data-export";
import type { WhoCanMessage } from "@aresocial/shared/validations/messages";
import type { ProfilePrivacy } from "@aresocial/shared/validations/profile-privacy";
import { ProfileVisibilityCard } from "./profile-visibility-card";
import { WhoCanMessageCard } from "./who-can-message-card";

type Props = {
  whoCanMessage: WhoCanMessage;
  profilePrivacy: ProfilePrivacy;
  blocked: BlockedUser[];
  dataExport: DataExportState;
  /** "12 MB", formatted on the server. */
  exportSize: string | null;
};

export function PrivacySettings({ whoCanMessage, profilePrivacy, blocked, dataExport, exportSize }: Props) {
  return (
    <div className="space-y-4">
      <WhoCanMessageCard value={whoCanMessage} />
      <ProfileVisibilityCard value={profilePrivacy} />
      <DataExportCard state={dataExport} size={exportSize} />
      <BlockedUsersCard blocked={blocked} />
    </div>
  );
}

/* ── Download your data (#157) ───────────────────────────────────────────── */

const STATUS_CHIP = {
  PENDING: { tone: "warning", label: "Preparing" },
  READY: { tone: "success", label: "Ready" },
  EXPIRED: { tone: "neutral", label: "Expired" },
  FAILED: { tone: "danger", label: "Failed" },
} as const;

/** How often the page checks on an export that is still being prepared. */
const PENDING_REFRESH_MS = 15_000;

function DataExportCard({ state, size }: { state: DataExportState; size: string | null }) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const { latest, nextRequestAt } = state;
  const preparing = latest?.status === "PENDING";

  // The worker finishes in the background; refresh until it does.
  useEffect(() => {
    if (!preparing) return;
    // Without a connection, Next would leave the page to refresh it (#370).
    const timer = setInterval(() => navigator.onLine && router.refresh(), PENDING_REFRESH_MS);
    return () => clearInterval(timer);
  }, [preparing, router]);

  function request() {
    send(async () => {
      const result = await callAction(() => requestDataExportAction());
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(("success" in result && result.success) || "We're preparing your data.");
      router.refresh();
    });
  }

  const chip = latest && STATUS_CHIP[latest.status];

  return (
    <SectionCard
      icon={<FileArchive />}
      title="Download your data"
      description="Get a copy of everything AreSocial keeps about you: your profile, posts, comments, votes, communities, messages and photos, as a ZIP of JSON files."
      action={chip && <Chip tone={chip.tone}>{chip.label}</Chip>}
    >
      <div className="space-y-3">
        {latest?.status === "PENDING" && (
          <InlineAlert tone="info">
            We&apos;re preparing your data. We&apos;ll email you when it&apos;s ready; you can leave this page.
          </InlineAlert>
        )}

        {latest?.status === "READY" && latest.expiresAt && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-surface-2 px-3 py-2.5">
            <p className="min-w-0 text-sm">
              <span className="font-semibold">Your data is ready</span>
              {size && <span className="text-fg-muted"> · {size}</span>}
              <span className="block text-fg-muted">Available until <ViewerDate date={latest.expiresAt} format={formatShortDate} />.</span>
            </p>
            <Button asChild size="sm">
              {/* A plain link, not <Link>: the route answers with a redirect to a fresh signed URL. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/api/data-export/download">
                <Download /> Download
              </a>
            </Button>
          </div>
        )}

        {latest?.status === "EXPIRED" && latest.expiresAt && (
          <p className="text-sm text-fg-muted">
            Your last copy expired on <ViewerDate date={latest.expiresAt} format={formatShortDate} /> and was deleted.
          </p>
        )}

        {latest?.status === "FAILED" && (
          <InlineAlert tone="danger">{latest.failureReason ?? "Preparing your data failed."}</InlineAlert>
        )}

        {!preparing && (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant={latest?.status === "READY" ? "outline" : "primary"} size="sm" onClick={request} disabled={isPending || nextRequestAt !== null}>
              {isPending && <Loader2 className="animate-spin" />}
              {latest?.status === "FAILED" ? "Try again" : latest ? "Request a new copy" : "Request my data"}
            </Button>
            {nextRequestAt && (
              <p className="text-sm text-fg-muted">You can ask for a new copy after <ViewerDate date={nextRequestAt} format={formatShortDate} />.</p>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}

/* ── Blocked users (#89) ─────────────────────────────────────────────────── */

/** The people the viewer blocked, newest first, each with Unblock (#89). */
function BlockedUsersCard({ blocked }: { blocked: BlockedUser[] }) {
  return (
    <SectionCard
      icon={<ShieldBan />}
      title="Blocked users"
      description="You don't see posts or comments from people you block. They aren't told."
    >
      {blocked.length === 0 ? (
        <EmptyState
          size="sm"
          icon={<UserX />}
          title="You haven't blocked anyone"
          description="To block someone, open their profile and choose Block."
        />
      ) : (
        <ItemList>
          {blocked.map((user) => (
            <BlockedRow key={user.id} user={user} />
          ))}
        </ItemList>
      )}
    </SectionCard>
  );
}

function BlockedRow({ user }: { user: BlockedUser }) {
  const { unblock, isPending } = useBlock(user.id, user.handle);
  const handle = handleLabel(user.handle, user.username);

  return (
    <Item
      leading={<Avatar name={user.handle} src={user.image} />}
      actions={
        <Button variant="outline" size="sm" onClick={unblock} disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" />} Unblock
        </Button>
      }
    >
      <p className="truncate font-semibold">
        {user.username ? (
          <Link href={`/u/${user.username}`} className="hover:underline">
            {handle}
          </Link>
        ) : (
          handle
        )}
      </p>
      <ItemMeta>
        {user.name && user.name !== user.handle && <span className="truncate">{user.name}</span>}
        <span>
          Blocked <RelativeTime date={user.blockedAt} suffix />
        </span>
      </ItemMeta>
    </Item>
  );
}

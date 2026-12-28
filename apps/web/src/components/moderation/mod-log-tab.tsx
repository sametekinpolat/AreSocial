"use client";

import { useState } from "react";
import { type LucideIcon, Ban, Check, Crown, DoorClosed, DoorOpen, Eye, EyeOff, MicOff, Pin, PinOff, ScrollText, Settings2, ShieldMinus, ShieldPlus, Tag, Trash2, Undo2, UserCog, X } from "lucide-react";
import { IconBadge } from "@/components/ui/icon-badge";
import type { Tone } from "@/components/ui/tones";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { EmptyState } from "@/components/ui/empty-state";
import { displayName } from "@/lib/format";
import { modLogDetails } from "@aresocial/shared/moderation";

type ModLogEntry = {
  id: string;
  action: string;
  details: unknown;
  createdAt: Date;
  moderator: { id: string; username: string | null };
  targetUser: { id: string; username: string | null } | null;
  targetPost: { title: string } | null;
  targetComment: { body: string } | null;
};

type Group = "content" | "members" | "team" | "reports";

const ACTIONS: Record<string, { label: string; icon: LucideIcon; tone: Tone; group: Group }> = {
  REMOVE_POST: { label: "removed a post", icon: Trash2, tone: "danger", group: "content" },
  REMOVE_COMMENT: { label: "removed a comment", icon: Trash2, tone: "danger", group: "content" },
  RESTORE_POST: { label: "restored a post", icon: Undo2, tone: "success", group: "content" },
  RESTORE_COMMENT: { label: "restored a comment", icon: Undo2, tone: "success", group: "content" },
  PIN_POST: { label: "pinned a post", icon: Pin, tone: "tint", group: "content" },
  UNPIN_POST: { label: "unpinned a post", icon: PinOff, tone: "neutral", group: "content" },
  HIDE_LINK_PREVIEW: { label: "hid a link preview", icon: EyeOff, tone: "warning", group: "content" },
  SHOW_LINK_PREVIEW: { label: "showed a link preview", icon: Eye, tone: "neutral", group: "content" },
  CHANGE_POST_FLAIR: { label: "changed the flair of a post by", icon: Tag, tone: "neutral", group: "content" },
  BAN_USER: { label: "banned", icon: Ban, tone: "danger", group: "members" },
  MUTE_USER: { label: "muted", icon: MicOff, tone: "warning", group: "members" },
  UNBAN_USER: { label: "unbanned", icon: Undo2, tone: "success", group: "members" },
  UNMUTE_USER: { label: "unmuted", icon: Undo2, tone: "success", group: "members" },
  UPDATE_SETTINGS: { label: "updated settings", icon: Settings2, tone: "neutral", group: "team" },
  ASSIGN_MODERATOR: { label: "made a moderator:", icon: ShieldPlus, tone: "tint", group: "team" },
  REMOVE_MODERATOR: { label: "removed moderator", icon: ShieldMinus, tone: "warning", group: "team" },
  UPDATE_MODERATOR_PERMISSIONS: { label: "changed permissions for", icon: UserCog, tone: "neutral", group: "team" },
  CLOSE_COMMUNITY: { label: "closed the community", icon: DoorClosed, tone: "danger", group: "team" },
  REOPEN_COMMUNITY: { label: "reopened the community", icon: DoorOpen, tone: "success", group: "team" },
  DELETE_COMMUNITY: { label: "deleted the community", icon: Trash2, tone: "danger", group: "team" },
  RESTORE_COMMUNITY: { label: "restored the community", icon: Undo2, tone: "success", group: "team" },
  TRANSFER_COMMUNITY_OWNERSHIP: { label: "transferred ownership to", icon: Crown, tone: "warning", group: "team" },
  RESOLVE_REPORT: { label: "resolved a report", icon: Check, tone: "success", group: "reports" },
  DISMISS_REPORT: { label: "dismissed a report", icon: X, tone: "neutral", group: "reports" },
};

const FALLBACK = { label: "", icon: ScrollText, tone: "neutral" as Tone, group: "team" as Group };

const DAY = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" });
const TIME = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

export function ModLogTab({ entries }: { entries: ModLogEntry[] }) {
  const [group, setGroup] = useState<"all" | Group>("all");

  const displayed = group === "all" ? entries : entries.filter((e) => (ACTIONS[e.action] ?? FALLBACK).group === group);

  // Group consecutive entries by calendar day for a timeline feel.
  const days: { day: string; items: ModLogEntry[] }[] = [];
  for (const e of displayed) {
    const day = DAY.format(new Date(e.createdAt));
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(e);
    else days.push({ day, items: [e] });
  }

  const count = (g: Group) => entries.filter((e) => (ACTIONS[e.action] ?? FALLBACK).group === g).length;

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="Filter log"
        value={group}
        onChange={setGroup}
        options={[
          { value: "all", label: "All", count: entries.length },
          { value: "content", label: "Content", count: count("content") },
          { value: "members", label: "Members", count: count("members") },
          { value: "reports", label: "Reports", count: count("reports") },
          { value: "team", label: "Team", count: count("team") },
        ]}
      />

      {days.length === 0 ? (
        <EmptyState size="sm" icon={<ScrollText />} title="Nothing logged yet" description="Every mod action is recorded here." />
      ) : (
        days.map(({ day, items }) => (
          <section key={day}>
            <h3 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">{day}</h3>
            <ol className="relative space-y-1 rounded-card border border-line bg-surface p-2 shadow-card">
              {items.map((entry) => {
                const meta = ACTIONS[entry.action] ?? { ...FALLBACK, label: entry.action.toLowerCase().replace(/_/g, " ") };
                const Icon = meta.icon;
                const { reason, forPlatform } = modLogDetails(entry.details);
                return (
                  <li key={entry.id} className="flex gap-3 rounded-control p-2">
                    <IconBadge tone={meta.tone} size="sm">
                      <Icon />
                    </IconBadge>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug">
                        <span className="font-semibold">{displayName(entry.moderator, "A mod")}</span>{" "}
                        <span className="text-fg-muted">{meta.label}{forPlatform && " for AreSocial"}</span>
                        {entry.targetUser && <span className="font-semibold"> {displayName(entry.targetUser)}</span>}
                      </p>
                      {entry.targetPost && <p className="mt-0.5 truncate text-sm text-fg-muted">“{entry.targetPost.title}”</p>}
                      {entry.targetComment && (
                        <p className="mt-0.5 line-clamp-1 text-sm text-fg-muted">“{entry.targetComment.body}”</p>
                      )}
                      {reason && <p className="mt-0.5 break-words text-sm italic text-fg-muted">{reason}</p>}
                    </div>
                    <time className="shrink-0 pt-0.5 text-xs tabular-nums text-fg-subtle" dateTime={new Date(entry.createdAt).toISOString()}>
                      {TIME.format(new Date(entry.createdAt))}
                    </time>
                  </li>
                );
              })}
            </ol>
          </section>
        ))
      )}
    </div>
  );
}

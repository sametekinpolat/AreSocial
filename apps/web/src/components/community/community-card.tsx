"use client";

import Link from "next/link";
import { Lock, ShieldAlert, Users } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { Cover } from "@/components/ui/cover";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { JoinButton } from "@/components/community/join-button";
import { CommunityTheme } from "@/components/community/community-theme";
import { useMembership } from "@/hooks/use-membership";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

export type CommunityCardData = {
  id: string;
  name: string;
  description: string | null;
  memberCount: number;
  isNsfw?: boolean;
  /** Closed (#196): nobody can join, so non-members get no Join button. */
  isClosed?: boolean;
  /** Moderator-chosen colour; falls back to one derived from the name. */
  color?: string | null;
};

/**
 * Community tile in its own colour. The whole card links to the community;
 * the join button works in place.
 */
export function CommunityCard({
  community,
  isMember = false,
  isOwner = false,
  isLoggedIn,
  onGuestAction,
  onMembershipChange,
  preview,
  className,
}: {
  community: CommunityCardData;
  isMember?: boolean;
  /** The viewer owns it: shows "Owner" instead of a Leave button. */
  isOwner?: boolean;
  isLoggedIn: boolean;
  /** Called instead of joining when logged out. */
  onGuestAction?: () => void;
  /** Called after joining or leaving here, so lists around the card can follow. */
  onMembershipChange?: (isMember: boolean) => void;
  /** Static preview (create form): no link, no join. */
  preview?: boolean;
  className?: string;
}) {
  const membership = useMembership(community, isMember, onMembershipChange);
  const memberCount = community.memberCount + (membership.isMember ? 1 : 0) - (isMember ? 1 : 0);

  return (
    <CommunityTheme
      name={community.name}
      color={community.color ?? null}
      as="article"
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card transition-[border-color,transform] duration-200",
        !preview && "hover:-translate-y-0.5 hover:border-tint-line",
        className
      )}
    >
      <Cover className="h-16 sm:h-20" />
      <div className="flex flex-1 flex-col px-4 pb-4">
        <div className="-mt-7 flex items-end justify-between gap-2">
          <CommunityAvatar name={community.name} color={community.color} size="lg" className="ring-4 ring-surface" />
          {!preview && !(community.isClosed && !membership.isMember) && (
            <JoinButton
              communityName={community.name}
              membership={membership}
              isLoggedIn={isLoggedIn}
              isOwner={isOwner}
              onGuestAction={onGuestAction}
              className="relative z-10"
            />
          )}
        </div>

        <h3 className="mt-2 truncate font-display text-lg font-semibold">
          {preview ? (
            <span>c/{community.name || "your_community"}</span>
          ) : (
            <Link
              href={`/communities/${community.name}`}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              c/{community.name}
            </Link>
          )}
        </h3>
        <p className={cn("mt-1 line-clamp-2 flex-1 text-sm", community.description ? "text-fg-muted" : "text-fg-subtle")}>
          {community.description || "No description yet."}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Chip tone="tint">
            <Users /> {formatCount(memberCount)} {memberCount === 1 ? "member" : "members"}
          </Chip>
          {community.isClosed && (
            <Chip>
              <Lock /> Closed
            </Chip>
          )}
          {community.isNsfw && (
            <Chip tone="danger">
              <ShieldAlert /> NSFW
            </Chip>
          )}
        </div>
      </div>
    </CommunityTheme>
  );
}

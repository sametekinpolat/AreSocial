"use client";

import { Ban, Check, Crown } from "lucide-react";
import { BANNED_MESSAGE } from "@aresocial/shared/restrictions";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import type { useMembership } from "@/hooks/use-membership";
import { cn } from "@/lib/utils";

/**
 * Join / Joined toggle driven by `useMembership`. Guests get `onGuestAction`
 * (usually the sign-in prompt) instead. The owner can't leave their own
 * community, so they see an "Owner" badge in place of the toggle, and a
 * banned person (#401) sees "Banned" in place of Join.
 */
export function JoinButton({
  communityName,
  membership,
  isLoggedIn,
  isOwner = false,
  isBanned = false,
  onGuestAction,
  size = "sm",
  className,
}: {
  communityName: string;
  membership: ReturnType<typeof useMembership>;
  isLoggedIn: boolean;
  isOwner?: boolean;
  isBanned?: boolean;
  onGuestAction?: () => void;
  size?: "sm" | "md";
  className?: string;
}) {
  if (isLoggedIn && isOwner) {
    return (
      <Chip
        tone="solid"
        size="md"
        aria-label={`You own c/${communityName}`}
        className={cn("justify-center", size === "md" ? "h-11 px-4" : "h-9 px-3.5", className)}
      >
        <Crown /> Owner
      </Chip>
    );
  }

  const joined = membership.isMember;
  if (isBanned && !joined) {
    return (
      <Chip
        tone="danger"
        size="md"
        title={BANNED_MESSAGE}
        aria-label={BANNED_MESSAGE}
        className={cn("justify-center", size === "md" ? "h-11 px-4" : "h-9 px-3.5", className)}
      >
        <Ban /> Banned
      </Chip>
    );
  }
  return (
    <Button
      size={size}
      variant={joined ? "soft" : "primary"}
      disabled={membership.isPending}
      onClick={isLoggedIn ? membership.toggle : onGuestAction}
      aria-pressed={joined}
      aria-label={joined ? `Leave c/${communityName}` : `Join c/${communityName}`}
      className={className}
    >
      {joined ? (
        <>
          <Check /> Joined
        </>
      ) : (
        "Join"
      )}
    </Button>
  );
}

"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { useMembership } from "@/hooks/use-membership";

/**
 * Join / Joined toggle driven by `useMembership`. Guests get `onGuestAction`
 * (usually the sign-in prompt) instead.
 */
export function JoinButton({
  communityName,
  membership,
  isLoggedIn,
  onGuestAction,
  size = "sm",
  className,
}: {
  communityName: string;
  membership: ReturnType<typeof useMembership>;
  isLoggedIn: boolean;
  onGuestAction?: () => void;
  size?: "sm" | "md";
  className?: string;
}) {
  const joined = membership.isMember;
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

"use client";

import { Lock } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { displayName } from "@/lib/format";

/** Moderation-only helpers. Generic pieces live in components/ui. */

export function UserAvatar({ user }: { user: { username: string | null; email: string | null } }) {
  return <Avatar name={displayName(user)} size="sm" />;
}

/** Shown when the current moderator lacks the permission for a tab. */
export function NoPermission({ what }: { what: string }) {
  return (
    <EmptyState
      size="sm"
      icon={<Lock />}
      title={`You can't manage ${what}`}
      description="Ask the community owner for this permission."
    />
  );
}

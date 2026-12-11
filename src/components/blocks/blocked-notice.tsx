"use client";

import { Ban, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useBlock } from "@/hooks/use-block";

/** Stands in for content by someone the viewer blocked, with a way back (#89). */
export function BlockedNotice({
  userId,
  handle,
  title = `You blocked u/${handle}`,
  description = "You won't see their posts or comments. Unblock them to see their content again.",
}: {
  userId: string;
  handle: string;
  title?: string;
  description?: string;
}) {
  const { unblock, isPending } = useBlock(userId, handle);
  return (
    <EmptyState
      icon={<Ban />}
      title={title}
      description={description}
      action={
        <Button variant="outline" onClick={unblock} disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" />} Unblock
        </Button>
      }
    />
  );
}

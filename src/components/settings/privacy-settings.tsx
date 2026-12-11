"use client";

import Link from "next/link";
import { Loader2, ShieldBan, UserX } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Item, ItemList, ItemMeta } from "@/components/ui/item-list";
import { RelativeTime } from "@/components/ui/relative-time";
import { SectionCard } from "@/components/ui/section-card";
import { useBlock } from "@/hooks/use-block";
import type { BlockedUser } from "@/lib/services/blocks";

/** The people the viewer blocked, newest first, each with Unblock (#89). */
export function PrivacySettings({ blocked }: { blocked: BlockedUser[] }) {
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
  const handle = `u/${user.handle}`;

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

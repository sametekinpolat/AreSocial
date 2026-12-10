"use client";

import { toast } from "@/components/ui/toast";
import Link from "next/link";
import { useState, useTransition } from "react";
import { FileText, Images, Pin, PinOff, Trash2 } from "lucide-react";
import { pinPostAction, removePostAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { slugify } from "@/lib/utils";
import { MetaDot, ItemMeta, Item, ItemList } from "@/components/ui/item-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ActionAlert, type ActionMessage } from "@/components/ui/inline-alert";
import { EmptyState } from "@/components/ui/empty-state";
import { displayName, formatShortDate } from "@/lib/format";
import { NoPermission, UserAvatar } from "./mod-ui";
import { RemovalForm } from "./removal-form";
import { HiddenPhotos } from "./hidden-photos";

type Post = {
  id: string;
  title: string;
  status: string;
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: Date;
  user: { username: string | null; email: string | null };
  mediaCount: number;
};

type PostsTabProps = {
  communityId: string;
  communityName: string;
  posts: Post[];
  canManagePosts: boolean;
};

type Filter = "all" | "pinned" | "removed";

const isRemoved = (p: Post) => p.isDeleted || p.status === "REMOVED";

export function PostsTab({ communityId, communityName, posts: initial, canManagePosts }: PostsTabProps) {
  const [posts, setPosts] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [message, setMessage] = useState<ActionMessage>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!canManagePosts) return <NoPermission what="posts" />;

  const displayed = posts.filter((p) =>
    filter === "removed" ? isRemoved(p) : filter === "pinned" ? p.isPinned && !isRemoved(p) : true
  );

  function handleRemove(postId: string, reason: string | undefined) {
    setMessage(null);
    startTransition(async () => {
      const result = await removePostAction(postId, communityId, reason);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, status: "REMOVED", isDeleted: true } : p)));
      setRemovingId(null);
      toast.success(result.success ?? "Post removed.");
    });
  }

  function handlePin(postId: string, pin: boolean) {
    setMessage(null);
    startTransition(async () => {
      const result = await pinPostAction(postId, communityId, pin);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, isPinned: pin } : p)));
      toast.success(result.success ?? (pin ? "Post pinned." : "Post unpinned."));
    });
  }

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="Filter posts"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All", count: posts.length },
          { value: "pinned", label: "Pinned", count: posts.filter((p) => p.isPinned && !isRemoved(p)).length },
          { value: "removed", label: "Removed", count: posts.filter(isRemoved).length },
        ]}
      />

      <ActionAlert message={message} />

      {displayed.length === 0 ? (
        <EmptyState size="sm" icon={<FileText />} title="No posts here" />
      ) : (
        <ItemList>
          {displayed.map((post) => {
            const removed = isRemoved(post);
            return (
              <Item
                key={post.id}
                muted={removed}
                leading={<UserAvatar user={post.user} />}
                actions={
                  !removed && removingId !== post.id ? (
                    <>
                      <Button
                        size="sm"
                        variant="soft"
                        disabled={isPending}
                        onClick={() => handlePin(post.id, !post.isPinned)}
                        className="max-sm:flex-1"
                      >
                        {post.isPinned ? <PinOff /> : <Pin />}
                        {post.isPinned ? "Unpin" : "Pin"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => setRemovingId(post.id)}
                        className="text-danger hover:bg-danger-soft hover:text-danger max-sm:flex-1"
                      >
                        <Trash2 />
                        Remove
                      </Button>
                    </>
                  ) : removed && post.mediaCount > 0 ? (
                    <Button
                      size="sm"
                      variant="soft"
                      aria-expanded={viewingId === post.id}
                      onClick={() => setViewingId(viewingId === post.id ? null : post.id)}
                      className="max-sm:flex-1"
                    >
                      <Images />
                      {viewingId === post.id ? "Hide photos" : "View photos"}
                    </Button>
                  ) : null
                }
                footer={
                  viewingId === post.id ? (
                    <HiddenPhotos postId={post.id} />
                  ) : removingId === post.id ? (
                    <RemovalForm
                      id={post.id}
                      what="post"
                      isPending={isPending}
                      onConfirm={(reason) => handleRemove(post.id, reason)}
                      onCancel={() => setRemovingId(null)}
                    />
                  ) : null
                }
              >
                <Link
                  href={`/communities/${communityName}/comments/${post.id}/${slugify(post.title)}`}
                  className="line-clamp-2 font-semibold leading-snug hover:underline"
                >
                  {post.title}
                </Link>
                <ItemMeta>
                  <span>{displayName(post.user)}</span>
                  <MetaDot />
                  <span>{formatShortDate(post.createdAt)}</span>
                  {post.isPinned && !removed && (
                    <Chip tone="tint">
                      <Pin /> Pinned
                    </Chip>
                  )}
                  {removed && <Chip tone="danger">Removed</Chip>}
                </ItemMeta>
              </Item>
            );
          })}
        </ItemList>
      )}
    </div>
  );
}

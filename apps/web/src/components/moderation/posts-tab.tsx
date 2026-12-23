"use client";

import { toast } from "@/components/ui/toast";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Eye, EyeOff, FileText, ImageOff, Images, Pin, PinOff, Tag, Trash2 } from "lucide-react";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { setPostFlairAction } from "@/actions/flairs";
import { FlairPicker } from "@/components/flairs/flair-picker";
import { pinPostAction, removeLinkPreviewImageAction, removePostAction, setLinkPreviewHiddenAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { callAction } from "@/lib/call-action";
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
  user: { id: string; username: string | null };
  mediaCount: number;
  linkUrl: string | null;
  /** A moderator hid this post's link preview (#104). */
  linkPreviewHiddenByMod: boolean;
  previewHasImage: boolean;
  flair: FlairOption | null;
};

type PostsTabProps = {
  communityId: string;
  communityName: string;
  posts: Post[];
  /** Active flairs (#320) a moderator can give a post. */
  flairs?: FlairOption[];
  canManagePosts: boolean;
  /** Only global moderators can remove a preview image from every post (#104). */
  isGlobalModerator?: boolean;
  /** Posts in a deleted community (#399) have no page, so their photos open here. */
  communityDeleted?: boolean;
};

type Filter = "all" | "pinned" | "removed";

const isRemoved = (p: Post) => p.isDeleted || p.status === "REMOVED";

export function PostsTab({ communityId, communityName, posts: initial, flairs = [], canManagePosts, isGlobalModerator = false, communityDeleted = false }: PostsTabProps) {
  const [posts, setPosts] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [message, setMessage] = useState<ActionMessage>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [removingImageId, setRemovingImageId] = useState<string | null>(null);
  const [flairingId, setFlairingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!canManagePosts) return <NoPermission what="posts" />;

  const displayed = posts.filter((p) =>
    filter === "removed" ? isRemoved(p) : filter === "pinned" ? p.isPinned && !isRemoved(p) : true
  );

  function handleRemove(postId: string, reason: string | undefined) {
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(() => removePostAction(postId, communityId, reason));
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
      const result = await callAction(() => pinPostAction(postId, communityId, pin));
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, isPinned: pin } : p)));
      toast.success(result.success ?? (pin ? "Post pinned." : "Post unpinned."));
    });
  }

  /** Runs a moderation action and applies `change` to the post when it succeeds. */
  function run(postId: string, action: () => Promise<{ error?: string; success?: string }>, change: Partial<Post>) {
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(action);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, ...change } : p)));
      setRemovingImageId(null);
      setFlairingId(null);
      if (result.success) toast.success(result.success);
    });
  }

  const togglePreview = (post: Post) =>
    run(post.id, () => setLinkPreviewHiddenAction(post.id, communityId, !post.linkPreviewHiddenByMod), {
      linkPreviewHiddenByMod: !post.linkPreviewHiddenByMod,
    });

  const setFlair = (post: Post, flairId: string | null) =>
    run(post.id, () => setPostFlairAction(post.id, communityId, flairId), {
      flair: flairId ? (flairs.find((f) => f.id === flairId) ?? post.flair) : null,
    });

  const removeImage = (post: Post) =>
    run(post.id, () => removeLinkPreviewImageAction(post.id), { previewHasImage: false });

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
            const photosButton = (removed || communityDeleted) && post.mediaCount > 0 && (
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
            );
            return (
              <Item
                key={post.id}
                muted={removed}
                leading={<UserAvatar user={post.user} />}
                actions={
                  !removed && removingId !== post.id ? (
                    <>
                      {photosButton}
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
                      {post.linkUrl && (
                        <Button
                          size="sm"
                          variant="soft"
                          disabled={isPending}
                          onClick={() => togglePreview(post)}
                          className="max-sm:flex-1"
                        >
                          {post.linkPreviewHiddenByMod ? <Eye /> : <EyeOff />}
                          {post.linkPreviewHiddenByMod ? "Show preview" : "Hide preview"}
                        </Button>
                      )}
                      {isGlobalModerator && post.previewHasImage && !post.linkPreviewHiddenByMod && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isPending}
                          aria-expanded={removingImageId === post.id}
                          onClick={() => setRemovingImageId(post.id)}
                          className="max-sm:flex-1"
                        >
                          <ImageOff />
                          Remove image
                        </Button>
                      )}
                      {(flairs.length > 0 || post.flair) && (
                        <Button
                          size="sm"
                          variant="soft"
                          disabled={isPending}
                          aria-expanded={flairingId === post.id}
                          onClick={() => setFlairingId(flairingId === post.id ? null : post.id)}
                          className="max-sm:flex-1"
                        >
                          <Tag />
                          Flair
                        </Button>
                      )}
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
                  ) : removed ? (
                    photosButton || null
                  ) : null
                }
                footer={
                  removingImageId === post.id ? (
                    <div className="space-y-2 rounded-control border border-line p-3 text-sm">
                      <p>
                        This removes the preview image from <strong>every post with this link</strong>, in every community.
                        The title stays, and the image is kept as evidence.
                      </p>
                      <div className="flex gap-2">
                        <Button size="sm" variant="danger" disabled={isPending} onClick={() => removeImage(post)}>
                          Remove image everywhere
                        </Button>
                        <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setRemovingImageId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : flairingId === post.id ? (
                    <FlairPicker
                      flairs={flairs}
                      current={post.flair}
                      value={post.flair?.id ?? null}
                      onChange={(flairId) => setFlair(post, flairId)}
                      disabled={isPending}
                      className="rounded-control border border-line p-3"
                    />
                  ) : removingId === post.id ? (
                    <RemovalForm
                      id={post.id}
                      what="post"
                      isPending={isPending}
                      onConfirm={(reason) => handleRemove(post.id, reason)}
                      onCancel={() => setRemovingId(null)}
                    />
                  ) : viewingId === post.id ? (
                    <HiddenPhotos postId={post.id} />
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
                  {post.flair && (
                    <Chip tone="tint" color={post.flair.colorHex}>
                      {post.flair.name}
                    </Chip>
                  )}
                  {post.linkPreviewHiddenByMod && !removed && (
                    <Chip tone="neutral">
                      <EyeOff /> Preview hidden
                    </Chip>
                  )}
                </ItemMeta>
              </Item>
            );
          })}
        </ItemList>
      )}
    </div>
  );
}

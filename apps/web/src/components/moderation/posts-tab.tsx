"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, FileText, ImageOff, Images, Pin, PinOff, Tag, Trash2 } from "lucide-react";
import type { ModerationListedPost, ModerationPostsResponse } from "@aresocial/shared/api";
import type { ModerationPostFilter } from "@aresocial/shared/validations/api";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { setPostFlairAction } from "@/actions/flairs";
import { FlairPicker } from "@/components/flairs/flair-picker";
import { getModeratedPostsAction, pinPostAction, removeLinkPreviewImageAction, removePostAction, setLinkPreviewHiddenAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useModAction } from "@/hooks/use-mod-action";
import { slugify } from "@/lib/utils";
import { MetaDot, ItemMeta, Item, ItemList } from "@/components/ui/item-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ActionAlert } from "@/components/ui/inline-alert";
import { EmptyState } from "@/components/ui/empty-state";
import { displayName, formatShortDate } from "@/lib/format";
import { ModList, useModList } from "./mod-list";
import { NoPermission, UserAvatar } from "./mod-ui";
import { RemovalForm } from "./removal-form";
import { HiddenPhotos } from "./hidden-photos";
import { RemovedList } from "./removed-list";

type PostsTabProps = {
  communityId: string;
  communityName: string;
  /** A new value each time the server sends the page, so the list is read again. */
  version: unknown;
  /** Active flairs (#320) a moderator can give a post. */
  flairs?: FlairOption[];
  canManagePosts: boolean;
  /** Only global moderators can remove a preview image from every post (#104). */
  isGlobalModerator?: boolean;
  /** Posts in a deleted community (#399) have no page, so their photos open here. */
  communityDeleted?: boolean;
};

type Filter = ModerationPostFilter | "removed";

const LOAD = {
  all: (communityId: string, cursor: string | null) => getModeratedPostsAction(communityId, "all", cursor),
  pinned: (communityId: string, cursor: string | null) => getModeratedPostsAction(communityId, "pinned", cursor),
  // RemovedList loads its own.
  removed: null,
};

/** The form open under a post; one at a time. */
type FormKind = "remove" | "image" | "flair";

const isRemoved = (p: ModerationListedPost) => p.isDeleted || p.status === "REMOVED";
const canRemoveImage = (p: ModerationListedPost) => p.previewHasImage && !p.linkPreviewHiddenByMod;

/** Every filter covers the whole community, a page at a time (#463). Every action here refreshes the list (#367). */
export function PostsTab({ communityId, communityName, version, flairs = [], canManagePosts, isGlobalModerator = false, communityDeleted = false }: PostsTabProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [form, setForm] = useState<{ id: string; kind: FormKind } | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const { message, isPending: isSending, run, explainClosed } = useModAction();
  const list = useModList<ModerationListedPost, ModerationPostsResponse>(communityId, canManagePosts ? LOAD[filter] : null, version);
  const [pinned, setPinned] = useState<number>();
  // The number stays while another filter loads.
  if (list.page && list.page.pinned !== pinned) setPinned(list.page.pinned);
  const isPending = isSending || list.isRefreshing;

  // Someone else removed the post, or its preview image, whose form is open.
  if (form && !isPending && list.items) {
    const post = list.items.find((p) => p.id === form.id);
    const gone = !post || isRemoved(post) ? "post" : form.kind === "image" && !canRemoveImage(post) ? "preview image" : null;
    if (gone) {
      setForm(null);
      explainClosed(gone);
    }
  }

  if (!canManagePosts) return <NoPermission what="posts" />;

  const close = () => setForm(null);
  const toggle = (id: string, kind: FormKind) => setForm(form?.id === id && form.kind === kind ? null : { id, kind });
  const isOpen = (post: ModerationListedPost, kind: FormKind) => form?.id === post.id && form.kind === kind;

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="Filter posts"
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setForm(null);
          setViewingId(null);
        }}
        options={[
          { value: "all", label: "All" },
          { value: "pinned", label: "Pinned", count: pinned },
          { value: "removed", label: "Removed" },
        ]}
      />

      <ActionAlert message={message} />

      {filter === "removed" ? (
        <RemovedList what="post" communityId={communityId} version={version} isPending={isPending} run={run} />
      ) : (
        <ModList list={list} label="Loading posts" empty={<EmptyState size="sm" icon={<FileText />} title="No posts here" />}>
          <ItemList>
            {list.items?.map((post) => {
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
                    !removed && !isOpen(post, "remove") ? (
                      <>
                        {photosButton}
                        <Button
                          size="sm"
                          variant="soft"
                          disabled={isPending}
                          onClick={() => run(() => pinPostAction(post.id, communityId, !post.isPinned), post.isPinned ? "Post unpinned." : "Post pinned.")}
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
                            onClick={() =>
                              run(
                                () => setLinkPreviewHiddenAction(post.id, communityId, !post.linkPreviewHiddenByMod),
                                post.linkPreviewHiddenByMod ? "Preview shown." : "Preview hidden."
                              )
                            }
                            className="max-sm:flex-1"
                          >
                            {post.linkPreviewHiddenByMod ? <Eye /> : <EyeOff />}
                            {post.linkPreviewHiddenByMod ? "Show preview" : "Hide preview"}
                          </Button>
                        )}
                        {isGlobalModerator && canRemoveImage(post) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isPending}
                            aria-expanded={isOpen(post, "image")}
                            onClick={() => toggle(post.id, "image")}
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
                            aria-expanded={isOpen(post, "flair")}
                            onClick={() => toggle(post.id, "flair")}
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
                          onClick={() => toggle(post.id, "remove")}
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
                    isOpen(post, "image") ? (
                      <div className="space-y-2 rounded-control border border-line p-3 text-sm">
                        <p>
                          This removes the preview image from <strong>every post with this link</strong>, in every community.
                          The title stays, and the image is kept as evidence.
                        </p>
                        <div className="flex gap-2">
                          <Button size="sm" variant="danger" disabled={isPending} onClick={() => run(() => removeLinkPreviewImageAction(post.id), "Image removed.", close)}>
                            Remove image everywhere
                          </Button>
                          <Button size="sm" variant="ghost" disabled={isPending} onClick={close}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : isOpen(post, "flair") ? (
                      <FlairPicker
                        flairs={flairs}
                        current={post.flair}
                        value={post.flair?.id ?? null}
                        onChange={(flairId) => run(() => setPostFlairAction(post.id, communityId, flairId), "Flair updated.", close)}
                        disabled={isPending}
                        className="rounded-control border border-line p-3"
                      />
                    ) : isOpen(post, "remove") ? (
                      <RemovalForm
                        id={post.id}
                        what="post"
                        isEvent={post.isEvent}
                        isPending={isPending}
                        onConfirm={(reason) => run(() => removePostAction(post.id, communityId, reason), "Post removed.", close)}
                        onCancel={close}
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
        </ModList>
      )}
    </div>
  );
}

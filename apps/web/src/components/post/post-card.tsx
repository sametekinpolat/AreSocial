"use client";

import { startTransition, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Bookmark, BookmarkCheck, CalendarDays, Check, Ellipsis, Flag, MessageCircle, PenLine, Pin, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Chip } from "@/components/ui/chip";
import { RelativeTime } from "@/components/ui/relative-time";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { CommunityTheme } from "@/components/community/community-theme";
import { MarkdownContent } from "@/components/markdown-content";
import { RichTextContent } from "@/components/rich-text/rich-text-content";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { PostEditor, preloadPostEditor } from "@/components/post/editor/lazy-post-editor";
import type { PostEditorHandle } from "@/components/post/editor/post-editor";
import { PostMediaView } from "@/components/post/media/post-media";
import { ReportSheet } from "@/components/reports/report-sheet";
import { EMPTY_DRAFT, draftProblem, draftSnapshot, editToFormData, postMediaToDraft, revokeMediaDraft, savedBody, type PostDraft } from "@/lib/post-draft";
import { draftPlace, draftSent, dropDraft, keepDraft, keptDraft, onDraftSent } from "@/lib/unsent-drafts";
import { fromPlainText } from "@aresocial/shared/rich-text/plain-text";
import { autolinkDoc } from "@aresocial/shared/rich-text/autolink";
import { VoteControl, useOptimisticVote } from "@/components/post/vote-control";
import { useCardDoubleTap } from "@/components/post/double-tap-upvote";
import { EventTicket, announceRsvp } from "@/components/post/event-ticket";
import { deletePostAction, getPostBodyAction, savePostAction, updatePostAction, votePostAction } from "@/actions/posts";
import { rsvpEventAction } from "@/actions/events";
import { callAction } from "@/lib/call-action";
import { cn, slugify } from "@/lib/utils";
import { formatCount } from "@/lib/format";
import { UserLink } from "@/components/user/user-link";
import { UserBadge } from "@/components/ui/user-badge";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useDiscardSheet } from "@/hooks/use-discard-sheet";
import { useMountedRef } from "@/hooks/use-mounted-ref";
import { useSend } from "@/hooks/use-send";
import { useShare } from "@/hooks/use-share";
import { changeLoadedItem } from "@/hooks/use-infinite-feed";
import { useOptimisticSave } from "@/hooks/use-optimistic-save";
import { useUploadSwitches } from "@/hooks/use-upload-switches";
import { useCommunityFlairs } from "@/hooks/use-community-flairs";
import { FlairPicker } from "@/components/flairs/flair-picker";
import { flairProblem } from "@aresocial/shared/validations/flair";
import { toast } from "@/components/ui/toast";

import type { PostCardData } from "@aresocial/shared/posts";
import type { Dated } from "@/lib/dated";
import type { HighlightSegment } from "@/lib/search/query";
import { HighlightedText } from "@/components/ui/highlighted-text";

/** An unsaved edit, kept while the tab is open (#368). */
type KeptEdit = { draft: PostDraft; flairId: string | null };

export type { PostCardData, PostEventInfo } from "@aresocial/shared/posts";

/**
 * Body of a post. Posts store a rich text document; older posts written
 * before the editor only have Markdown in `body`, which still renders.
 */
function PostBody({ post, preview, className }: { post: PostCardData; preview?: boolean; className?: string }) {
  // Lists send only the excerpt (#206): plain text, with web addresses in link colour like the full body (#148).
  if (preview && !post.content && !post.body) {
    const doc = post.excerpt ? fromPlainText(post.excerpt) : null;
    return doc ? <RichTextContent doc={autolinkDoc(doc)} preview className={className} /> : null;
  }
  if (post.content) return <RichTextContent doc={post.content} preview={preview} className={className} />;
  if (post.body) return <MarkdownContent content={post.body} preview={preview} className={className} />;
  return null;
}

/**
 * Feed cards keep media posts clean: photo and video cards (and link embeds
 * with a preview image) show only the header and media; the body appears
 * once the post is opened. A link without a preview shows the link, then the
 * body.
 */
function showsBodyInCard(post: PostCardData) {
  const media = post.media;
  if (!media) return true;
  if (media.kind === "link") return !media.preview?.imageUrl;
  return false;
}

/**
 * Post card used by every feed.
 *
 * - `context="feed"`: header shows the community (home feed, profile…).
 * - `context="community"`: we're already inside the community, so the header
 *   shows the author instead.
 *
 * - `variant="detail"`: the post page — full body, title as the page heading,
 *   comment button jumps to the thread.
 *
 * Logged-out users: if `onGuestAction` is given, voting/RSVP calls it (e.g. to
 * show a sign-in prompt); otherwise those controls are disabled.
 */
export function PostCard({
  post,
  context = "feed",
  variant = "card",
  index = 0,
  onGuestAction,
  onDeleted,
  onSavedChange,
  highlight,
}: {
  post: PostCardData & Dated;
  context?: "feed" | "community";
  variant?: "card" | "detail";
  index?: number;
  onGuestAction?: () => void;
  /** Called after the author deletes the post. */
  onDeleted?: () => void;
  /** Called after the viewer saves or unsaves the post (#108). */
  onSavedChange?: (saved: boolean) => void;
  /** Search results (#124): matched words in the title, and the matching part of the body. */
  highlight?: { title: HighlightSegment[]; snippet: HighlightSegment[] | null };
}) {
  const isDetail = variant === "detail";
  const { data: session } = useSession();
  const isLoggedIn = !!session?.user;
  const isOwner = session?.user?.id === post.authorId;
  const [isRsvping, startRsvpTransition] = useTransition();
  const [eventState, setEventState] = useState(post.event);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isSaving, sendEdit] = useSend();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [draft, setDraft] = useState<PostDraft>(EMPTY_DRAFT);
  // Feed cards carry only an excerpt (#206): editing loads the full body first.
  const [fullBody, setFullBody] = useState<Pick<PostCardData, "content" | "body"> | null>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  // Flair (#320): the community's choices load when editing starts.
  const flairChoice = useCommunityFlairs(isEditing ? post.communityName : null, undefined, "name");
  const [editFlairId, setEditFlairId] = useState<string | null>(post.flair?.id ?? null);
  const flairChanged = editFlairId !== (post.flair?.id ?? null);
  const editFlairProblem = flairChanged ? flairProblem(flairChoice, editFlairId) : null;

  // Save reads the editor itself; `draft` can lag a render behind (#141).
  const editorRef = useRef<PostEditorHandle>(null);
  // The post's media as the edit form starts with it (photos count as uploaded).
  const initialMedia = useMemo(() => postMediaToDraft(post.media), [post.media]);
  const original = (body: Pick<PostCardData, "content" | "body">): PostDraft => ({ title: post.title, ...savedBody(body), media: initialMedia });
  const viewerId = session?.user?.id ?? null;
  const editPlace = draftPlace.postEdit(post.id);
  const editChanged = isEditing && (flairChanged || draftSnapshot(draft) !== draftSnapshot(original(fullBody ?? post)));
  useEffect(() => {
    if (!isEditing) return;
    if (editChanged) keepDraft(viewerId, editPlace, { draft, flairId: editFlairId } satisfies KeptEdit, draftSnapshot(draft));
    else dropDraft(viewerId, editPlace);
  }, [isEditing, editChanged, viewerId, editPlace, draft, editFlairId]);
  // Saved by a card of this post that was left while it was saving.
  useEffect(() => onDraftSent(viewerId, editPlace, () => setIsEditing(false)), [viewerId, editPlace]);

  /** Opens the form with the edit kept earlier, or with the post as it is. */
  function openEditor(body: Pick<PostCardData, "content" | "body">) {
    const kept = keptDraft<KeptEdit>(viewerId, editPlace);
    setDraft(kept?.draft ?? original(body));
    setEditFlairId(kept ? kept.flairId : (post.flair?.id ?? null));
    setIsEditing(true);
  }

  function closeEditor() {
    dropDraft(viewerId, editPlace);
    revokeMediaDraft(draft.media);
    setActionError(null);
    setIsEditing(false);
  }
  const optionsRef = useRef<HTMLButtonElement>(null);
  const discard = useDiscardSheet({
    kind: "edit",
    onDiscard: closeEditor,
    focusText: () => editorRef.current?.focus(),
    focusAfterDiscard: () => optionsRef.current?.focus(),
  });

  function startEditing() {
    setActionError(null);
    if (post.content || post.body || !post.excerpt || fullBody) {
      openEditor(fullBody ?? post);
      return;
    }
    setIsLoadingEdit(true);
    startTransition(async () => {
      const result = await callAction(() => getPostBodyAction(post.id));
      setIsLoadingEdit(false);
      if ("error" in result) {
        setActionError(result.error ?? "Couldn't load the post.");
        return;
      }
      setFullBody(result);
      openEditor(result);
    });
  }
  const uploadSwitches = useUploadSwitches();
  const mounted = useMountedRef();
  const { share, copied } = useShare();

  const { score, myVote, vote, isPending: isVoting } = useOptimisticVote({
    id: post.id,
    asOf: post.asOf,
    upvotes: post.upvotes,
    downvotes: post.downvotes,
    myVote: post.myVote,
    send: (value) => votePostAction(post.id, value),
  });

  const {
    saved,
    toggle: toggleSave,
    isPending: isSavingPost,
  } = useOptimisticSave({
    id: post.id,
    asOf: post.asOf,
    isSaved: post.isSaved,
    send: (next) => savePostAction(post.id, next),
    onChange: onSavedChange,
  });

  const postUrl = `/communities/${post.communityName}/comments/${post.id}/${slugify(post.title)}`;
  const guestCanTrigger = !isLoggedIn && !!onGuestAction;

  function handleVote(value: 1 | -1) {
    if (!isLoggedIn) {
      onGuestAction?.();
      return;
    }
    vote(value);
  }

  /** Double-tap (#109): only ever adds an upvote, never removes one. */
  function handleUpvote() {
    if (myVote !== 1) handleVote(1);
  }

  // Double-click or double-tap the card's empty space to upvote (#109).
  const cardDoubleTap = useCardDoubleTap({ onUpvote: handleUpvote, disabled: isEditing });

  function handleRsvp() {
    if (!isLoggedIn) {
      onGuestAction?.();
      return;
    }
    if (!eventState) return;
    const prev = eventState;
    const going = !prev.isParticipating;
    setEventState({ ...prev, isParticipating: going, participantCount: prev.participantCount + (going ? 1 : -1) });
    startRsvpTransition(async () => {
      const result = await callAction(() => rsvpEventAction(prev.id, post.communityName, going));
      setEventState(
        "error" in result ? prev : { ...prev, isParticipating: result.going, participantCount: result.participantCount }
      );
      announceRsvp(result);
    });
  }

  function handleSave() {
    if (!isLoggedIn) {
      onGuestAction?.();
      return;
    }
    toggleSave();
  }

  const handleShare = () => share({ title: post.title, path: postUrl });

  function handleEditSubmit() {
    const read = editorRef.current?.readDraft();
    const latest = read?.draft ?? draft;
    const problem = read?.error ?? draftProblem(latest, { switches: uploadSwitches }) ?? editFlairProblem;
    if (problem) {
      setActionError(problem);
      return;
    }
    // The flair is sent only when it changed ("" removes it).
    const formData = editToFormData(latest, initialMedia, { postId: post.id, flairId: flairChanged ? (editFlairId ?? "") : undefined });

    setActionError(null);

    sendEdit(async () => {
      const result = await callAction(() => updatePostAction(formData));
      if (result.error) {
        setActionError(result.error);
        // Nothing on the page shows it any more. The edit is kept.
        if (!mounted.current) toast.error(`Your edit wasn't saved. ${result.error}`);
        return;
      }
      if (mounted.current) dropDraft(viewerId, editPlace);
      draftSent(viewerId, editPlace, draftSnapshot(latest));
      revokeMediaDraft(latest.media);
      setIsEditing(false);
      setFullBody(null);
      if ("post" in result && result.post) changeLoadedItem(post.authorId, post.id, result.post);
      toast.success("Post updated");
    });
  }

  function handleDelete() {
    const formData = new FormData();
    formData.set("postId", post.id);

    setIsDeleting(true);
    setActionError(null);

    startTransition(async () => {
      const result = await callAction(() => deletePostAction(formData));
      setIsDeleting(false);
      if (result.error) {
        // Close the sheet so the card's error shows.
        setConfirmingDelete(false);
        setActionError(result.error);
        return;
      }
      setConfirmingDelete(false);
      toast.success("Post deleted");
      changeLoadedItem(post.authorId, post.id, null);
      onDeleted?.();
    });
  }

  const commentsHref = isDetail ? "#comments" : postUrl;

  // The full-screen photo viewer shares this card's vote state.
  const photoViewer = {
    title: post.title,
    authorHandle: post.authorHandle,
    authorUsername: post.authorUsername,
    authorImage: post.authorImage,
    communityName: post.communityName,
    createdAt: post.createdAt,
    score,
    myVote,
    onVote: handleVote,
    voteDisabled: isVoting || (!isLoggedIn && !guestCanTrigger),
    closeBeforeVote: !isLoggedIn,
    commentsHref,
    commentCount: post.commentCount,
  };

  return (
    <CommunityTheme
      as="article"
      name={post.communityName}
      id={`post-${post.id}`}
      className="group relative animate-rise overflow-hidden data-[detail=true]:hover:border-line rounded-card border border-line bg-surface shadow-card transition-[border-color,box-shadow] duration-200 hover:border-tint-line data-[pinned=true]:border-tint-line data-[pinned=true]:bg-tint-softer"
      data-pinned={post.isPinned ? "true" : undefined}
      data-detail={isDetail ? "true" : undefined}
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
    >
      {/* community colour edge */}
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-tint opacity-80" />

      <div {...cardDoubleTap.handlers} className="relative flex touch-manipulation flex-col gap-3 p-4 pl-5 sm:p-5 sm:pl-6">
        {/* Meta row */}
        <div className="flex items-center gap-2.5">
          {context === "feed" ? (
            <>
              <Link href={`/communities/${post.communityName}`} className="shrink-0">
                <CommunityAvatar name={post.communityName} size="md" />
              </Link>
              <div className="min-w-0 flex-1 leading-tight">
                <Link
                  href={`/communities/${post.communityName}`}
                  className="block truncate text-sm font-bold hover:text-tint-text"
                >
                  c/{post.communityName}
                </Link>
                <p className="truncate text-xs text-fg-muted">
                  <UserLink username={post.authorUsername} label={post.authorHandle} className="hover:text-fg" />
                  {post.authorBadge && <UserBadge badge={post.authorBadge} className="ml-1" />}
                  <span className="mx-1.5 text-fg-subtle">•</span>
                  <RelativeTime date={post.createdAt} />
                </p>
              </div>
            </>
          ) : (
            <>
              <UserLink username={post.authorUsername} label={post.authorHandle} className="shrink-0">
                <Avatar name={post.authorHandle} src={post.authorImage} size="md" />
              </UserLink>
              <div className="min-w-0 flex-1 leading-tight">
                <span className="flex min-w-0 items-center gap-1">
                  <UserLink
                    username={post.authorUsername}
                    label={post.authorHandle}
                    className="block truncate text-sm font-bold hover:text-tint-text"
                  />
                  {post.authorBadge && <UserBadge badge={post.authorBadge} />}
                </span>
                <p className="truncate text-xs text-fg-muted">
                  <RelativeTime date={post.createdAt} suffix />
                </p>
              </div>
            </>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            {post.isPinned && (
              <Chip tone="tint">
                <Pin /> Pinned
              </Chip>
            )}
            {eventState && (
              <Chip tone="event">
                <CalendarDays /> Event
              </Chip>
            )}
          </div>

          {!isOwner && (isLoggedIn || guestCanTrigger) && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Post options" className="-mr-2">
                    <Ellipsis className="size-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => (isLoggedIn ? setIsReporting(true) : onGuestAction?.())}
                  >
                    <Flag /> Report post
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {isLoggedIn && (
                <ReportSheet
                  open={isReporting}
                  onOpenChange={setIsReporting}
                  target={{ kind: "post", postId: post.id }}
                  subject="this post"
                />
              )}
            </>
          )}

          {isOwner && !isEditing && (
            <DropdownMenu onOpenChange={(open) => open && preloadPostEditor()}>
              <DropdownMenuTrigger asChild>
                <Button ref={optionsRef} variant="ghost" size="icon-sm" aria-label="Post options" className="-mr-2">
                  <Ellipsis className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={startEditing} disabled={isLoadingEdit}>
                  <PenLine /> Edit post
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setConfirmingDelete(true)} disabled={isDeleting}>
                  <X /> Delete post
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {isOwner && (
            // The same words as the app's confirmation (#180).
            <ConfirmSheet
              open={confirmingDelete}
              onOpenChange={setConfirmingDelete}
              title="Delete post?"
              description="This can't be undone."
              confirmLabel="Delete"
              pendingLabel="Deleting…"
              pending={isDeleting}
              onConfirm={handleDelete}
            />
          )}
          {discard.sheet}
        </div>

        {/* Flair */}
        {post.flair && !isEditing && (
          <div>
            {/* The community's feed with this flair (#320). */}
            <Link href={`/communities/${post.communityName}?flair=${post.flair.id}`} className="inline-flex max-w-full rounded-chip hover:opacity-85">
              <Chip color={post.flair.colorHex} tone="tint">
                {post.flair.name}
              </Chip>
            </Link>
          </div>
        )}

        {/* Title / body or edit form */}
        {isEditing ? (
          <div className="space-y-3">
            <PostEditor
              initial={draft}
              onChange={setDraft}
              handleRef={editorRef}
              disabled={isSaving}
              autoFocus
              className="rounded-control border border-tint-line p-3 ring-4 ring-tint-softer"
            />
            {flairChoice && (
              <FlairPicker
                flairs={flairChoice.flairs}
                required={flairChoice.required && !!post.flair}
                current={post.flair}
                value={editFlairId}
                onChange={setEditFlairId}
                disabled={isSaving}
              />
            )}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleEditSubmit}
                disabled={isSaving || !!draftProblem(draft, { switches: uploadSwitches }) || !!editFlairProblem}
              >
                {isSaving ? "Saving…" : "Save"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => (editChanged ? discard.ask() : closeEditor())}
                disabled={isSaving}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : isDetail ? (
          <div className="space-y-3">
            <h1 className="font-display text-[1.6rem] font-bold leading-tight tracking-tight text-fg [text-wrap:balance] sm:text-3xl">
              {post.title}
            </h1>
            {post.media && <PostMediaView media={post.media} viewer={photoViewer} onUpvote={handleUpvote} loadAtOnce={index < 2 ? "first" : undefined} />}
            <PostBody post={post} className="text-[15px] leading-relaxed text-fg sm:text-base" />
          </div>
        ) : (
          <div className="space-y-2.5">
            <Link href={postUrl} className="block">
              <h3 className="text-[1.2rem] font-semibold leading-snug text-fg [text-wrap:pretty]">
                {highlight ? <HighlightedText segments={highlight.title} /> : post.title}
              </h3>
            </Link>
            {post.media && <PostMediaView media={post.media} viewer={photoViewer} onUpvote={handleUpvote} loadAtOnce={index < 2 ? "first" : undefined} />}
            {highlight?.snippet ? (
              <Link href={postUrl} className="block" tabIndex={-1}>
                <p className="line-clamp-3 text-[15px] leading-relaxed text-fg-muted">
                  <HighlightedText segments={highlight.snippet} />
                </p>
              </Link>
            ) : showsBodyInCard(post) && (post.content || post.body || post.excerpt) && (
              <Link href={postUrl} className="block" tabIndex={-1}>
                <PostBody post={post} preview className="line-clamp-3 text-[15px] leading-relaxed text-fg-muted" />
              </Link>
            )}
          </div>
        )}

        {eventState && (
          <EventTicket
            startTime={eventState.startTime}
            endTime={eventState.endTime}
            participantCount={eventState.participantCount}
            isParticipating={eventState.isParticipating}
            onRsvp={isLoggedIn || guestCanTrigger ? handleRsvp : undefined}
            disabled={isRsvping}
          />
        )}

        {actionError && (
          <InlineAlert tone="danger">{actionError}</InlineAlert>
        )}

        {/* Action bar */}
        <div className="-mx-1 flex items-center gap-2 pt-0.5">
          <VoteControl
            score={score}
            myVote={myVote}
            onVote={handleVote}
            disabled={isVoting || (!isLoggedIn && !guestCanTrigger)}
          />
          <Link
            href={commentsHref}
            className="flex h-10 items-center gap-2 rounded-chip bg-surface-2 px-4 text-sm font-semibold text-fg-muted transition-colors hover:bg-tint-soft hover:text-tint-text"
          >
            <MessageCircle className="size-[18px]" />
            <span className="tabular-nums">{formatCount(post.commentCount)}</span>
            <span className="sr-only">comments</span>
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSavingPost || (!isLoggedIn && !guestCanTrigger)}
            aria-pressed={saved}
            className={cn(
              "ml-auto flex h-10 items-center gap-2 rounded-chip px-3 text-sm font-semibold transition-colors hover:bg-surface-2 disabled:opacity-60",
              saved ? "text-tint-text" : "text-fg-muted hover:text-fg"
            )}
          >
            {saved ? <BookmarkCheck className="size-[18px]" /> : <Bookmark className="size-[18px]" />}
            <span className="sr-only sm:not-sr-only">{saved ? "Saved" : "Save"}</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="flex h-10 items-center gap-2 rounded-chip px-3 text-sm font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            {copied ? <Check className="size-[18px] text-success" /> : <Share2 className="size-[18px]" />}
            <span className="hidden sm:inline">{copied ? "Copied" : "Share"}</span>
          </button>
        </div>
        {cardDoubleTap.burst}
      </div>
    </CommunityTheme>
  );
}

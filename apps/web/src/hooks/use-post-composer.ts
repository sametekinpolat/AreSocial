"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { createPostAction, updatePostAction, type CreatePostState, type SavedPost } from "@/actions/posts";
import { callAction, type RequestFailure } from "@/lib/call-action";
import { toast } from "@/components/ui/toast";
import type { PostEditorHandle } from "@/components/post/editor/post-editor";
import { useUploadSwitches } from "@/hooks/use-upload-switches";
import {
  EMPTY_DRAFT,
  draftProblem,
  draftSnapshot,
  draftToFormData,
  isDraftEmpty,
  revokeMediaDraft,
  savedDraftToFormData,
  type PostDraft,
} from "@/lib/post-draft";
import { draftSent, dropDraft, keepDraft, keptDraft, onDraftSent } from "@/lib/unsent-drafts";
import { ALREADY_POSTED_MESSAGE, alreadyPostedIn, newClientKey } from "@aresocial/shared/client-key";
import { flairProblem } from "@aresocial/shared/validations/flair";
import type { CommunityFlairsResponse } from "@aresocial/shared/api";
import { useCommunityFlairs } from "@/hooks/use-community-flairs";
import { useMountedRef } from "@/hooks/use-mounted-ref";
import { useSend } from "@/hooks/use-send";

type Status = { type: "error" | "success"; text: string } | null;
type Community = { id: string; name: string };

/** Everything a composer needs to go on with a post later (#368). */
type Kept = {
  draft: PostDraft;
  /** The community picked on the home page. */
  community: Community | null;
  flairPick: { communityId: string | null; flairId: string | null } | null;
  /** Kept with the text, so trying again later still never posts twice (#369). */
  clientKey: string;
  saved: (SavedPost & { notice: string }) | null;
};

const blank = (): Kept => ({ draft: EMPTY_DRAFT, community: null, flairPick: null, clientKey: newClientKey(), saved: null });

/**
 * State and submit flow shared by every "create post" composer. Pass
 * `editorKey` as the PostEditor's `key`: it changes after a successful post,
 * which starts the editor over. Pass `editorRef` as its `handleRef`: submit
 * reads the editor through it, because `draft` can lag a render behind (#141).
 * Pass `draft` as its `initial`, so the editor opens with a kept draft.
 *
 * `place` names the composer (`draftPlace`). What is written there is kept
 * while the tab is open, until it's posted or `reset` (#368).
 *
 * `into` is the community the post goes to; without it the author picks one
 * with `setCommunity`. Its flairs (#320) are loaded for `flair`, unless the
 * page passes them as `initialFlairs`. A picked flair belongs to its
 * community, so switching communities clears it.
 *
 * A draft keeps its key until it's posted, so trying again after a lost
 * answer never posts twice (#369). If it was changed since a try that had in
 * fact worked, the composer goes on editing that post (`saved`): show
 * `notice`, the saved post's community, and `submitLabel` on the button.
 */
export function usePostComposer(place: string, { into, initialFlairs }: { into?: Community; initialFlairs?: CommunityFlairsResponse } = {}) {
  const userId = useSession().data?.user?.id ?? null;
  const [owner, setOwner] = useState(userId);
  const [state, setState] = useState<Kept>(() => keptDraft<Kept>(userId, place) ?? blank());
  const [editorKey, setEditorKey] = useState(0);
  const [status, setStatus] = useState<Status>(null);
  // Another account in the same tab goes on with its own draft.
  if (userId && owner !== userId) {
    setOwner(userId);
    setState(keptDraft<Kept>(userId, place) ?? blank());
    setEditorKey((k) => k + 1);
    setStatus(null);
  }

  const { draft, flairPick, clientKey, saved } = state;
  const patch = (change: Partial<Kept>) => setState((prev) => ({ ...prev, ...change }));
  const community = saved?.community ?? into ?? state.community;
  const target = community?.id ?? null;
  const flairChoice = useCommunityFlairs(target, initialFlairs);
  const flairId = flairPick && flairPick.communityId === target ? flairPick.flairId : null;
  const switches = useUploadSwitches();
  const editorRef = useRef<PostEditorHandle>(null);
  const [isPending, send] = useSend();
  const mounted = useMountedRef();
  const isEmpty = isDraftEmpty(draft);
  // Once a first try was posted, what is written is a change to it that isn't saved yet.
  const unsaved = !isEmpty || saved !== null;

  useEffect(() => {
    if (unsaved) keepDraft(userId, place, state, draftSnapshot(state.draft));
    else dropDraft(userId, place);
  }, [userId, place, state, unsaved]);

  /** Starts over. The community picked on the home page stays. */
  function reset() {
    revokeMediaDraft(draft.media);
    setState((prev) => ({ ...blank(), community: prev.community }));
    setEditorKey((k) => k + 1);
    setStatus(null);
  }

  // Posted by a copy of this composer that was left while it was sending.
  const resetIfSent = useRef<(snapshot: string) => void>(() => {});
  useEffect(() => {
    resetIfSent.current = (snapshot) => {
      if (!isPending && unsaved && draftSnapshot(draft) === snapshot) reset();
    };
  });
  useEffect(() => onDraftSent(userId, place, (snapshot) => resetIfSent.current(snapshot)), [userId, place]);

  function submit(onPosted?: () => void) {
    const read = editorRef.current?.readDraft();
    const latest = read?.draft ?? draft;
    const problem = read?.error ?? draftProblem(latest, { switches }) ?? flairProblem(flairChoice, flairId);
    if (problem) {
      setStatus({ type: "error", text: problem });
      return;
    }
    setStatus(null);
    send(async () => {
      const result: CreatePostState | RequestFailure = await callAction(() =>
        saved
          ? updatePostAction(savedDraftToFormData(latest, { postId: saved.id, flairId: flairId ?? "" }))
          : createPostAction({}, draftToFormData(latest, { communityId: target ?? undefined, flairId: flairId ?? undefined, clientKey }))
      );
      if (result.error) {
        setStatus({ type: "error", text: result.error });
        // Nothing on the page shows it any more. The draft is kept.
        if (!mounted.current) toast.error(`Your post wasn't sent. ${result.error}`);
        return;
      }
      if ("saved" in result && result.saved) {
        const { community: where, flairId: savedFlair } = result.saved;
        const moved = where.id !== target;
        const notice = moved ? alreadyPostedIn(where.name) : ALREADY_POSTED_MESSAGE;
        // The flair picked now belongs to the other community, so the post keeps its own.
        patch({ saved: { ...result.saved, notice }, ...(moved && { flairPick: { communityId: where.id, flairId: savedFlair } }) });
        if (!mounted.current) toast.info(notice);
        return;
      }
      reset();
      draftSent(userId, place, draftSnapshot(latest));
      toast.success(("success" in result && result.success) || "Post published");
      onPosted?.();
    });
  }

  return {
    draft,
    setDraft: (next: PostDraft) => patch({ draft: next }),
    editorKey,
    editorRef,
    status,
    setStatus,
    isPending,
    /** Where the post goes; null until one is picked. */
    community,
    setCommunity: (next: Community) => patch({ community: next }),
    saved,
    notice: saved?.notice ?? null,
    submitLabel: saved ? (isPending ? "Saving…" : "Save") : isPending ? "Posting…" : "Post",
    isEmpty,
    /** Closing would lose something, so ask first. */
    unsaved,
    canSubmit: !isPending && draftProblem(draft, { switches }) === null && flairProblem(flairChoice, flairId) === null,
    /** The community's flairs (null while loading) and the one picked. */
    flair: {
      choice: flairChoice,
      value: flairId,
      set: (id: string | null) => patch({ flairPick: { communityId: target, flairId: id } }),
    },
    submit,
    reset,
  };
}

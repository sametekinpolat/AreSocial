"use client";

import { useRef, useState, useTransition } from "react";
import { createPostAction } from "@/actions/posts";
import { callAction } from "@/lib/call-action";
import { toast } from "@/components/ui/toast";
import type { PostEditorHandle } from "@/components/post/editor/post-editor";
import { useUploadSwitches } from "@/hooks/use-upload-switches";
import { EMPTY_DRAFT, draftProblem, draftToFormData, isDraftEmpty, type PostDraft } from "@/lib/post-draft";
import { flairProblem } from "@aresocial/shared/validations/flair";
import type { CommunityFlairsResponse } from "@aresocial/shared/api";
import { useCommunityFlairs } from "@/hooks/use-community-flairs";

type Status = { type: "error" | "success"; text: string } | null;

/**
 * State and submit flow shared by every "create post" composer. Pass
 * `editorKey` as the PostEditor's `key`: it changes after a successful post,
 * which starts the editor over. Pass `editorRef` as its `handleRef`: submit
 * reads the editor through it, because `draft` can lag a render behind (#141).
 *
 * `communityId` is where the post goes: its flairs (#320) are loaded for
 * `flair`, unless the page passes them as `initialFlairs`. A picked flair
 * belongs to its community, so switching communities clears it.
 */
export function usePostComposer(communityId: string | null = null, initialFlairs?: CommunityFlairsResponse) {
  const flairChoice = useCommunityFlairs(communityId, initialFlairs);
  const [flairPick, setFlairPick] = useState<{ communityId: string | null; flairId: string | null } | null>(null);
  const flairId = flairPick && flairPick.communityId === communityId ? flairPick.flairId : null;
  const [draft, setDraft] = useState<PostDraft>(EMPTY_DRAFT);
  const switches = useUploadSwitches();
  const [editorKey, setEditorKey] = useState(0);
  const editorRef = useRef<PostEditorHandle>(null);
  const [status, setStatus] = useState<Status>(null);
  const [isPending, startTransition] = useTransition();

  function reset() {
    setDraft(EMPTY_DRAFT);
    setEditorKey((k) => k + 1);
    setStatus(null);
    setFlairPick(null);
  }

  function submit(extra: { communityId?: string } = {}, onPosted?: () => void) {
    const read = editorRef.current?.readDraft();
    const latest = read?.draft ?? draft;
    const problem = read?.error ?? draftProblem(latest, { switches }) ?? flairProblem(flairChoice, flairId);
    if (problem) {
      setStatus({ type: "error", text: problem });
      return;
    }
    setStatus(null);
    startTransition(async () => {
      const result = await callAction(() =>
        createPostAction({}, draftToFormData(latest, { ...extra, flairId: flairId ?? undefined }))
      );
      if (result.error) {
        setStatus({ type: "error", text: result.error });
        return;
      }
      reset();
      toast.success(("success" in result && result.success) || "Post published");
      onPosted?.();
    });
  }

  return {
    draft,
    setDraft,
    editorKey,
    editorRef,
    status,
    setStatus,
    isPending,
    isEmpty: isDraftEmpty(draft),
    canSubmit: !isPending && draftProblem(draft, { switches }) === null && flairProblem(flairChoice, flairId) === null,
    /** The community's flairs (null while loading) and the one picked. */
    flair: {
      choice: flairChoice,
      value: flairId,
      set: (id: string | null) => setFlairPick({ communityId, flairId: id }),
    },
    submit,
    reset,
  };
}

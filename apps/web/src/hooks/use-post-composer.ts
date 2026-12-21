"use client";

import { useRef, useState, useTransition } from "react";
import { createPostAction } from "@/actions/posts";
import { toast } from "@/components/ui/toast";
import type { PostEditorHandle } from "@/components/post/editor/post-editor";
import { useUploadSwitches } from "@/hooks/use-upload-switches";
import { EMPTY_DRAFT, draftProblem, draftToFormData, isDraftEmpty, type PostDraft } from "@/lib/post-draft";

type Status = { type: "error" | "success"; text: string } | null;

/**
 * State and submit flow shared by every "create post" composer. Pass
 * `editorKey` as the PostEditor's `key`: it changes after a successful post,
 * which starts the editor over. Pass `editorRef` as its `handleRef`: submit
 * reads the editor through it, because `draft` can lag a render behind (#141).
 */
export function usePostComposer() {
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
  }

  function submit(extra: { communityId?: string } = {}, onPosted?: () => void) {
    const read = editorRef.current?.readDraft();
    const latest = read?.draft ?? draft;
    const problem = read?.error ?? draftProblem(latest, { switches });
    if (problem) {
      setStatus({ type: "error", text: problem });
      return;
    }
    setStatus(null);
    startTransition(async () => {
      const result = await createPostAction({}, draftToFormData(latest, extra));
      if (result.error) {
        setStatus({ type: "error", text: result.error });
        return;
      }
      reset();
      toast.success(result.success ?? "Post published");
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
    canSubmit: !isPending && draftProblem(draft, { switches }) === null,
    submit,
    reset,
  };
}

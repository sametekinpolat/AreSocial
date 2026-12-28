"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import type { PostEditorHandle, PostEditorProps } from "@/components/post/editor/post-editor";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingRegion, Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { lazyComponent, useLazyComponent } from "@/hooks/use-lazy-component";
import { cn } from "@/lib/utils";
import { MISSING_SCRIPT_MESSAGE } from "@aresocial/shared/request-errors";

const editor = lazyComponent<PostEditorProps>("The post editor", () => import("@/components/post/editor/post-editor").then((m) => m.PostEditor));

export const preloadPostEditor = editor.preload;

/** For what opens a composer: loads the editor when someone is about to press it. A touch counts as entering. */
export const preloadPostEditorProps = { onPointerEnter: preloadPostEditor, onFocus: preloadPostEditor };

/**
 * The post editor, for every page (#422). Its code would add about a
 * third to a reading page's scripts, so it loads only when someone starts writing.
 *
 * Until it's there, `handleRef` is empty and `onChange` isn't called, so the
 * parent keeps the draft it has. An editor that comes late takes the focus,
 * unless the writer has moved on (#420).
 */
export function PostEditor({ handleRef, autoFocus, ...props }: PostEditorProps) {
  const { Component, failed } = useLazyComponent(editor);
  // `autoFocus` is only for an editor that is there at once.
  const [atOnce] = useState(Component !== null);
  const handle = useRef<PostEditorHandle>(null);
  useImperativeHandle(
    handleRef,
    () =>
      // Empty until the editor is there, like any ref.
      (Component && {
        readDraft: () => handle.current!.readDraft(),
        focus: () => handle.current?.focus(),
      }) as PostEditorHandle,
    [Component]
  );

  // What has the focus while the editor loads; nothing else had it when it's still that.
  const waitingAt = useRef<Element | null>(null);
  useEffect(() => {
    if (!Component) {
      waitingAt.current = document.activeElement;
    } else if (waitingAt.current) {
      const now = document.activeElement;
      if (now === document.body || now === waitingAt.current) handle.current?.focus();
      waitingAt.current = null;
    }
  }, [Component]);

  if (Component) return <Component {...props} autoFocus={autoFocus && atOnce} handleRef={handle} />;

  const isSheet = props.layout === "sheet";
  return (
    <div className={cn(isSheet && "min-h-0 flex-1 p-4", props.className)}>
      {failed ? (
        <InlineAlert tone="danger">{MISSING_SCRIPT_MESSAGE}</InlineAlert>
      ) : (
        // As tall as an empty editor, whose toolbar takes two rows from `md` up, so the page doesn't jump.
        <LoadingRegion label="Loading the editor" className={cn("space-y-4", !isSheet && "min-h-45 md:min-h-54")}>
          <Skeleton className="h-7 w-1/2" />
          <SkeletonText lines={3} />
        </LoadingRegion>
      )}
    </div>
  );
}

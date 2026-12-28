"use client";

import { useEffect, useRef } from "react";

/**
 * Brings the comment a link asked for into view and focuses it (#419), once
 * per visit: after Back or a reload the browser puts the page back where it
 * was. Returns the ref for that comment.
 */
export function useLinkedComment(id: string | undefined) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!id || window.history.state?.shownComment === id) return;
    // A frame later the thread has the width of this screen (`useMediaQuery`).
    const frame = requestAnimationFrame(() => {
      const comment = ref.current;
      if (!comment) return;
      window.history.replaceState({ ...window.history.state, shownComment: id }, "");
      comment.focus({ preventScroll: true });
      // In the middle, so the comment it answers shows too; a long one from its start.
      comment.scrollIntoView({ block: comment.offsetHeight < window.innerHeight / 2 ? "center" : "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);
  return ref;
}

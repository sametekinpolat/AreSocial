"use client";

import { useRef, useState } from "react";
import { DISCARD_LABEL, DISCARD_QUESTIONS, KEEP_EDITING_LABEL, type DiscardKind } from "@aresocial/shared/composer";
import { ConfirmSheet } from "@/components/confirm-sheet";

/**
 * Asks before something written is thrown away (#368), in the app's words.
 * Render `sheet`, and call `ask` when a form with unsent changes would close.
 * Escape and a click outside mean "Keep editing".
 */
export function useDiscardSheet({
  kind,
  onDiscard,
  focusText,
  focusAfterDiscard,
}: {
  kind: DiscardKind;
  onDiscard: () => void;
  /** Puts the cursor back in the text after "Keep editing". */
  focusText: () => void;
  /** Where the focus goes once the form is closed. */
  focusAfterDiscard?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const discarded = useRef(false);
  const { title, message } = DISCARD_QUESTIONS[kind];

  return {
    ask: () => {
      discarded.current = false;
      setOpen(true);
    },
    sheet: (
      <ConfirmSheet
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={message}
        confirmLabel={DISCARD_LABEL}
        cancelLabel={KEEP_EDITING_LABEL}
        onConfirm={() => {
          discarded.current = true;
          setOpen(false);
          onDiscard();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (discarded.current) focusAfterDiscard?.();
          else focusText();
        }}
      />
    ),
  };
}

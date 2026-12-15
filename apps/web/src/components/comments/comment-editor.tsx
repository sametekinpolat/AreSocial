"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { Bold, Code, EyeOff, Italic, List, ListOrdered, Quote, SquareCode, Strikethrough } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CharCount } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from "@/components/ui/toolbar";
import { LinkPopover } from "@/components/post/editor/link-popover";
import { commentExtensions } from "@/components/rich-text/editor-extensions";
import { RichTextError, sanitizeRichText, type RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { toCommentDoc } from "@aresocial/shared/rich-text/comment";
import { toPlainText } from "@aresocial/shared/rich-text/plain-text";
import { COMMENT_LIMITS } from "@aresocial/shared/validations/post";
import { cn } from "@/lib/utils";

type Read = { content: RichTextDoc | null; length: number; error: string | null };

/** The comment as the server will see it: sanitised, reduced to the comment subset, with its plain-text length. */
function read(editor: Editor): Read {
  try {
    const doc = sanitizeRichText(editor.getJSON(), "Comment");
    const content = doc ? toCommentDoc(doc) : null;
    return { content, length: toPlainText(content).length, error: null };
  } catch (error) {
    return { content: null, length: 0, error: error instanceof RichTextError ? error.message : "Comment is not valid." };
  }
}

export type CommentEditorProps = {
  /** Starting document; remount (change `key`) to start over. */
  initial?: RichTextDoc | null;
  placeholder: string;
  label: string;
  submitLabel: string;
  pendingLabel: string;
  pending: boolean;
  onSubmit: (content: RichTextDoc) => void;
  /** Shows Cancel, and Esc cancels too. */
  onCancel?: () => void;
  autoFocus?: boolean;
};

/**
 * The compact comment editor (#156): the post editor's formatting without
 * headings, superscript, tables or media, a counter for the 300-character
 * limit, Cmd/Ctrl+Enter to send and Esc to cancel. Loaded only once someone
 * starts writing (see `CommentComposer`), so the post page stays light.
 */
export default function CommentEditor({
  initial,
  placeholder,
  label,
  submitLabel,
  pendingLabel,
  pending,
  onSubmit,
  onCancel,
  autoFocus = true,
}: CommentEditorProps) {
  const [state, setState] = useState<Read>(() => {
    const content = initial ?? null;
    return { content, length: toPlainText(content).length, error: null };
  });
  const max = COMMENT_LIMITS.bodyMax;
  const canSend = !pending && !state.error && state.length > 0 && state.length <= max;

  // Key handlers are set once with the editor; they read the latest callbacks here.
  const latest = useRef<{ submit: () => void; onCancel?: () => void }>({ submit: () => {} });

  const extensions = useMemo(() => commentExtensions({ placeholder }), [placeholder]);
  const editor = useEditor({
    extensions,
    content: initial ?? undefined,
    autofocus: autoFocus ? "end" : false,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": label },
      handleKeyDown: (_view, event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          latest.current.submit();
          return true;
        }
        if (event.key === "Escape" && latest.current.onCancel) {
          latest.current.onCancel();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => setState(read(editor)),
  });

  // Reads the editor itself, not `state`, which may be a render behind.
  const submit = () => {
    if (!editor || pending) return;
    const now = read(editor);
    if (now.content && !now.error && now.length > 0 && now.length <= max) onSubmit(now.content);
  };
  useEffect(() => {
    latest.current = { submit, onCancel };
  });

  const marks = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            strike: e.isActive("strike"),
            link: e.isActive("link"),
            bulletList: e.isActive("bulletList"),
            orderedList: e.isActive("orderedList"),
            spoiler: e.isActive("spoiler"),
            blockquote: e.isActive("blockquote"),
            code: e.isActive("code"),
            codeBlock: e.isActive("codeBlock"),
          }
        : null,
  });

  const toolsDisabled = pending || !editor;
  // Code blocks take no inline formatting, like the post editor (#180).
  const markToolsDisabled = toolsDisabled || !!marks?.codeBlock;
  const run = (fn: (e: Editor) => void) => () => {
    if (editor) fn(editor);
  };
  const over = state.length > max;

  return (
    <form
      data-slot="comment-editor"
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div
        className={cn(
          "rounded-control border border-transparent bg-surface-2 transition-[background-color,border-color,box-shadow] duration-150",
          "focus-within:border-tint focus-within:bg-surface focus-within:ring-4 focus-within:ring-tint-soft",
          over && "border-danger ring-4 ring-danger-soft",
          pending && "opacity-60"
        )}
      >
        <EditorContent
          editor={editor}
          className="rich-text rich-text-editor max-h-72 min-h-20 cursor-text overflow-y-auto px-4 py-3 text-[15px] leading-relaxed text-fg"
          onClick={() => {
            if (editor && !editor.isFocused) editor.commands.focus();
          }}
        />
        <div className="flex items-end gap-2 border-t border-line px-2 py-1">
          {/* One row that scrolls sideways at every width: the comment column is narrow. */}
          <Toolbar
            aria-label="Comment formatting"
            className="flex-1 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] pr-6 md:flex-nowrap md:overflow-x-auto"
          >
            <ToolbarGroup aria-label="Text style">
              <ToolbarButton label="Bold" icon={<Bold />} active={marks?.bold} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleBold().run())} />
              <ToolbarButton label="Italic" icon={<Italic />} active={marks?.italic} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleItalic().run())} />
              <ToolbarButton label="Strikethrough" icon={<Strikethrough />} active={marks?.strike} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleStrike().run())} />
              <ToolbarButton label="Spoiler" icon={<EyeOff />} active={marks?.spoiler} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleSpoiler().run())} />
            </ToolbarGroup>
            <ToolbarSeparator />
            <ToolbarGroup aria-label="Links and lists">
              <LinkPopover editor={editor} active={!!marks?.link} disabled={markToolsDisabled} />
              <ToolbarButton label="Bullet list" icon={<List />} active={marks?.bulletList} disabled={toolsDisabled} onClick={run((e) => e.chain().focus().toggleBulletList().run())} />
              <ToolbarButton label="Numbered list" icon={<ListOrdered />} active={marks?.orderedList} disabled={toolsDisabled} onClick={run((e) => e.chain().focus().toggleOrderedList().run())} />
            </ToolbarGroup>
            <ToolbarSeparator />
            <ToolbarGroup aria-label="Blocks">
              <ToolbarButton label="Quote" icon={<Quote />} active={marks?.blockquote} disabled={toolsDisabled} onClick={run((e) => e.chain().focus().toggleBlockquote().run())} />
              <ToolbarButton label="Code" icon={<Code />} active={marks?.code} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleCode().run())} />
              <ToolbarButton label="Code block" icon={<SquareCode />} active={marks?.codeBlock} disabled={toolsDisabled} onClick={run((e) => e.chain().focus().toggleCodeBlock().run())} />
            </ToolbarGroup>
          </Toolbar>
          <CharCount count={state.length} max={max} className={cn("shrink-0 pr-1 leading-10 md:leading-9", over && "text-danger")} />
        </div>
      </div>
      {state.error && <InlineAlert tone="danger">{state.error}</InlineAlert>}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!canSend}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}

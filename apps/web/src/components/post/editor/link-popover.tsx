"use client";

import { useId, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Link as LinkIcon, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ToolbarButton } from "@/components/ui/toolbar";
import { normalizeHref } from "@aresocial/shared/rich-text/schema";

/**
 * Inline link with custom display text. Readers see the text plus a small
 * arrow, never the raw URL.
 */
export function LinkPopover({ editor, active, disabled }: { editor: Editor | null; active: boolean; disabled: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [href, setHref] = useState("");
  const [error, setError] = useState<string | null>(null);

  function prefill() {
    if (!editor) return;
    // Select the whole link when the cursor sits inside one.
    editor.chain().extendMarkRange("link").run();
    const { from, to } = editor.state.selection;
    setText(editor.state.doc.textBetween(from, to, " "));
    setHref((editor.getAttributes("link").href as string | undefined) ?? "");
    setError(null);
  }

  function apply() {
    if (!editor) return;
    const url = normalizeHref(href);
    if (!url) {
      setError("Enter a valid http(s) link.");
      return;
    }
    const label = text.trim() || url;
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .insertContent({ type: "text", text: label, marks: [{ type: "link", attrs: { href: url } }] })
      .unsetMark("link") // typing after the link starts plain text
      .run();
    setOpen(false);
  }

  function remove() {
    editor?.chain().focus().extendMarkRange("link").unsetLink().run();
    setOpen(false);
  }

  const hrefRef = useRef<HTMLInputElement>(null);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) prefill();
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <ToolbarButton label="Link" icon={<LinkIcon />} active={active} disabled={disabled} />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        initialFocus={hrefRef}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          editor?.commands.focus();
        }}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation(); // the composer around us is a form too
            apply();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-text`}>Text to show</Label>
            <Input
              id={`${id}-text`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. the race results"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-href`}>Link</Label>
            <Input
              ref={hrefRef}
              id={`${id}-href`}
              type="text"
              inputMode="url"
              value={href}
              onChange={(e) => {
                setHref(e.target.value);
                setError(null);
              }}
              placeholder="https://"
              aria-invalid={!!error || undefined}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            {error && (
              <p id={`${id}-error`} className="text-xs text-danger">
                {error}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            {active ? (
              <Button type="button" variant="ghost" size="sm" onClick={remove}>
                <Unlink /> Remove
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" size="sm" disabled={!href.trim()}>
              {active ? "Update link" : "Add link"}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

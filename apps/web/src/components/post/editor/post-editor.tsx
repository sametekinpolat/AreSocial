"use client";

import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import {
  Bold,
  Clapperboard,
  Code,
  EyeOff,
  Globe,
  Heading,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Quote,
  SquareCode,
  Strikethrough,
  Superscript,
  Table as TableIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CharCount } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from "@/components/ui/toolbar";
import { toast } from "@/components/ui/toast";
import { LinkPopover } from "@/components/post/editor/link-popover";
import { MediaDraftEditor } from "@/components/post/media/media-draft-editor";
import { postBodyExtensions } from "@/components/rich-text/editor-extensions";
import { BODY_HEADING_LEVEL, RichTextError, sanitizeRichText, type RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { toPlainText } from "@aresocial/shared/rich-text/plain-text";
import { POST_LIMITS } from "@aresocial/shared/validations/post";
import { MEDIA_LIMITS, checkMediaFile, formatMb, type MediaKind } from "@aresocial/shared/validations/media";
import { UPLOAD_KINDS, uploadBadge, uploadNotice, uploadsAllowed } from "@aresocial/shared/upload-switches";
import { refreshUploadSwitches, useUploadSwitches } from "@/hooks/use-upload-switches";
import { useMediaUploads } from "@/hooks/use-media-uploads";
import { useAutoHeight } from "@/hooks/use-auto-height";
import type { UploadState } from "@/lib/media/upload-client";
import { type LocalMediaFile, type MediaDraft, type PostDraft } from "@/lib/post-draft";
import { cn } from "@/lib/utils";

type Field = "title" | "body";

/**
 * Reads the editor directly. A composer submits what this returns rather than
 * the draft it got through `onChange`: that copy arrives a render later, so a
 * Post pressed before React catches up would send a stale body (#141).
 */
export type PostEditorHandle = {
  readDraft: () => { draft: PostDraft; error: string | null };
  /** Puts the cursor back where it was, in the title or the body. */
  focus: () => void;
};

type BodyRead = { content: RichTextDoc | null; length: number; error: null } | { error: string };

/** The body as the server will see it: sanitized, with its plain-text length. */
function readBody(editor: Editor): BodyRead {
  // Same checks as the server, so limits show up while typing.
  try {
    const content = sanitizeRichText(editor.getJSON());
    return { content, length: toPlainText(content).length, error: null };
  } catch (error) {
    return { error: error instanceof RichTextError ? error.message : "Post content is not valid." };
  }
}

export type PostEditorProps = {
  /**
   * Starting values; change `key` on the editor to start over. Uploads that a
   * kept draft (#368) hadn't finished start again. The parent owns the draft,
   * so it also releases the photos' previews (`revokeMediaDraft`).
   */
  initial?: Partial<Pick<PostDraft, "title" | "content" | "media">>;
  onChange: (draft: PostDraft) => void;
  disabled?: boolean;
  /**
   * `inline`: sits inside a card, grows with its content.
   * `sheet`: fills a full-screen composer; the toolbar is pinned to the bottom.
   * Switching keeps the text, the uploads and the cursor (#368).
   */
  layout?: "inline" | "sheet";
  /** Show the media section of the toolbar (off when editing a post). */
  allowMedia?: boolean;
  /** Overrides the photo/video upload switches (styleguide previews). */
  uploadsEnabled?: boolean;
  autoFocus?: boolean;
  titlePlaceholder?: string;
  bodyPlaceholder?: string;
  /** Rendered above the title (e.g. the community picker in the sheet). */
  header?: React.ReactNode;
  /** Lets the parent read the draft straight from the editor when it submits, and focus it. */
  handleRef?: React.Ref<PostEditorHandle>;
  className?: string;
};

/**
 * Post editor: a Header (title), an optional rich text Body, the post's media,
 * and a 4-part toolbar:
 *
 *   1. media: Link embed · Photo · Video (one kind per post)
 *   2. Bold · Italic · Strikethrough · Superscript · Heading
 *   3. Link with custom text · Bullet list · Numbered list
 *   4. Spoiler · Quote · Code · Code block · Table
 *
 * While the Header has focus, the body-only sections (2–4) are disabled.
 * The body is a JSON document (lib/rich-text) that the server re-validates.
 */
export function PostEditor({
  initial: given,
  onChange,
  disabled = false,
  layout = "inline",
  allowMedia = true,
  uploadsEnabled,
  autoFocus = false,
  titlePlaceholder = "Title",
  bodyPlaceholder = "Body text (optional)",
  header,
  handleRef,
  className,
}: PostEditorProps) {
  const id = useId();
  // Later values are what this editor itself reported.
  const [initial] = useState(given);
  const [title, setTitle] = useState(initial?.title ?? "");
  // Updated in the change handler itself, so readDraft never sees an old title.
  const latestTitle = useRef(title);
  const titleEl = useAutoHeight(title);
  const [body, setBody] = useState<{ content: RichTextDoc | null; length: number }>(() => ({
    content: initial?.content ?? null,
    length: toPlainText(initial?.content).length,
  }));
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [media, setMedia] = useState<MediaDraft | null>(initial?.media ?? null);
  const [focused, setFocused] = useState<Field | null>(autoFocus ? "title" : null);
  const [linkJustAdded, setLinkJustAdded] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  // Parents get one draft object whenever any part changes.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    onChangeRef.current({ title, content: body.content, bodyLength: body.length, media });
  }, [title, body, media]);

  const mediaRef = useRef(media);
  useEffect(() => {
    mediaRef.current = media;
  }, [media]);

  const extensions = useMemo(() => postBodyExtensions({ placeholder: bodyPlaceholder }), [bodyPlaceholder]);

  const editor = useEditor({
    extensions,
    content: initial?.content ?? undefined,
    editable: !disabled,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        id: `${id}-body`,
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Post body",
      },
    },
    onFocus: () => setFocused("body"),
    onUpdate: ({ editor }) => {
      const read = readBody(editor);
      if (read.error === null) setBody({ content: read.content, length: read.length });
      setBodyError(read.error);
    },
  });

  useImperativeHandle(handleRef, () => ({
    readDraft() {
      // Before the editor exists (it renders after mount) the state is all there is.
      const read: BodyRead =
        editor && !editor.isDestroyed
          ? readBody(editor)
          : bodyError !== null
            ? { error: bodyError }
            : { ...body, error: null };
      const base = { title: latestTitle.current, media: mediaRef.current };
      if (read.error !== null) return { draft: { ...base, content: null, bodyLength: 0 }, error: read.error };
      return { draft: { ...base, content: read.content, bodyLength: read.length }, error: null };
    },
    focus() {
      if (focused === "body") editor?.commands.focus();
      else titleEl.current?.focus({ preventScroll: true });
    },
  }));

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  const marks = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            strike: e.isActive("strike"),
            superscript: e.isActive("superscript"),
            heading: e.isActive("heading"),
            link: e.isActive("link"),
            bulletList: e.isActive("bulletList"),
            orderedList: e.isActive("orderedList"),
            spoiler: e.isActive("spoiler"),
            blockquote: e.isActive("blockquote"),
            code: e.isActive("code"),
            codeBlock: e.isActive("codeBlock"),
            table: e.isActive("table"),
          }
        : null,
  });

  /* ── Media ─────────────────────────────────────────────────────────── */

  // Runtime switches (#331), checked again each time an editor opens.
  const switches = useUploadSwitches({ refreshOnMount: allowMedia && uploadsEnabled === undefined });
  const photosEnabled = uploadsEnabled ?? uploadsAllowed(switches, "photos");
  const videoEnabled = uploadsEnabled ?? uploadsAllowed(switches, "video");
  const photoBadge = uploadsEnabled ? undefined : uploadBadge(switches, "photos");
  const videoBadge = uploadsEnabled ? undefined : uploadBadge(switches, "video");
  // Paused kinds (and photos turned off) get a notice; video that is off just shows "Soon".
  const uploadNotices =
    allowMedia && uploadsEnabled === undefined
      ? UPLOAD_KINDS.flatMap((kind) => {
          const { state } = switches[kind];
          const show = state === "maintenance" || (state === "off" && kind === "photos");
          return show ? [{ kind, text: uploadNotice(switches, kind) }] : [];
        })
      : [];

  function mediaDisabled(kind: MediaKind) {
    if (disabled) return true;
    if (media && media.kind !== kind) return true; // one media kind per post
    if (kind === "photos") return !photosEnabled;
    if (kind === "video") return !videoEnabled;
    return false;
  }

  // Photos upload in the background while the user writes; each item's
  // progress lives on the item itself (LocalMediaFile.upload).
  const photoUploads = useMediaUploads("POST_IMAGE", (localId: string, upload: UploadState) => {
    // A refusal may mean uploads were just paused (#331): show the new state.
    if (upload.status === "failed") void refreshUploadSwitches();
    setMedia((prev) =>
      prev?.kind === "photos"
        ? { kind: "photos", photos: prev.photos.map((p) => (p.id === localId ? { ...p, upload } : p)) }
        : prev
    );
  });

  // A kept draft whose uploads stopped when its composer was left (#368).
  const { start: startUpload } = photoUploads;
  useEffect(() => {
    if (mediaRef.current?.kind !== "photos") return;
    for (const { id, file, upload } of mediaRef.current.photos) {
      if (file && (upload?.status === "uploading" || upload?.status === "processing")) startUpload(id, file);
    }
  }, [startUpload]);

  function changeMedia(next: MediaDraft | null) {
    const kept = new Set(
      next?.kind === "photos" ? next.photos.map((p) => p.id) : next?.kind === "video" ? [next.video.id] : []
    );
    const old = media?.kind === "photos" ? media.photos : media?.kind === "video" ? [media.video] : [];
    for (const f of old) {
      if (kept.has(f.id)) continue;
      // Stop uploads and release previews that are no longer shown.
      photoUploads.cancel(f.id);
      if (f.file) URL.revokeObjectURL(f.previewUrl);
    }
    setMedia(next);
  }

  function toLocal(file: File): LocalMediaFile {
    return { id: crypto.randomUUID(), name: file.name, file, previewUrl: URL.createObjectURL(file) };
  }

  function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    const current = media?.kind === "photos" ? media.photos : [];
    const room = MEDIA_LIMITS.photosMax - current.length;
    const valid = Array.from(files).filter((f) => checkMediaFile("POST_IMAGE", f) === null);
    if (valid.length < files.length) toast.info(`Some files were skipped (photos only, up to ${formatMb(MEDIA_LIMITS.photoMaxBytes)} each).`);
    if (valid.length > room) toast.info(`A post can have up to ${MEDIA_LIMITS.photosMax} photos.`);
    const added = valid
      .slice(0, Math.max(0, room))
      .map((file): LocalMediaFile => ({ ...toLocal(file), upload: { status: "uploading", progress: 0 } }));
    if (!added.length) return;
    changeMedia({ kind: "photos", photos: [...current, ...added] });
    for (const item of added) photoUploads.start(item.id, item.file!);
  }

  /** Uploads a failed photo again, keeping its place and alt text. */
  function retryPhoto(id: string) {
    const photo = media?.kind === "photos" ? media.photos.find((p) => p.id === id) : undefined;
    if (!photo?.file || photo.upload?.status !== "failed") return;
    setMedia((prev) =>
      prev?.kind === "photos"
        ? { kind: "photos", photos: prev.photos.map((p) => (p.id === id ? { ...p, upload: { status: "uploading", progress: 0 } } : p)) }
        : prev
    );
    photoUploads.start(id, photo.file);
  }

  function setVideo(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (!(MEDIA_LIMITS.videoTypes as readonly string[]).includes(file.type)) {
      toast.error("Choose an MP4, WebM or MOV video.");
      return;
    }
    if (file.size > MEDIA_LIMITS.videoMaxBytes) {
      toast.error("That video is too large.");
      return;
    }
    changeMedia({ kind: "video", video: toLocal(file) });
  }

  /* ── Toolbar ───────────────────────────────────────────────────────── */

  // Body-only formatting is off while the Header is being edited.
  const bodyToolsDisabled = disabled || !editor || focused === "title";
  // Headings and code blocks take no inline formatting, like the app's editor (#180).
  const markToolsDisabled = bodyToolsDisabled || !!marks?.heading || !!marks?.codeBlock;
  const run = (fn: (e: Editor) => void) => () => {
    if (editor) fn(editor);
  };

  const toolbar = (
    <Toolbar aria-label="Formatting" className="-mx-1 flex-1 px-1">
      {allowMedia && (
        <>
          <ToolbarGroup aria-label="Media">
            <ToolbarButton
              label="Link embed"
              icon={<Globe />}
              active={media?.kind === "link"}
              disabled={mediaDisabled("link")}
              onClick={() => {
                if (media?.kind !== "link") {
                  setLinkJustAdded(true);
                  changeMedia({ kind: "link", url: "" });
                }
              }}
            />
            <ToolbarButton
              label="Photo"
              icon={<ImagePlus />}
              active={media?.kind === "photos"}
              disabled={mediaDisabled("photos")}
              badge={photoBadge}
              onClick={() => photoInput.current?.click()}
            />
            <ToolbarButton
              label="Video"
              icon={<Clapperboard />}
              active={media?.kind === "video"}
              disabled={mediaDisabled("video")}
              badge={videoBadge}
              onClick={() => videoInput.current?.click()}
            />
          </ToolbarGroup>
          <ToolbarSeparator />
        </>
      )}

      <ToolbarGroup aria-label="Text style">
        <ToolbarButton label="Bold" icon={<Bold />} active={marks?.bold} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleBold().run())} />
        <ToolbarButton label="Italic" icon={<Italic />} active={marks?.italic} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleItalic().run())} />
        <ToolbarButton label="Strikethrough" icon={<Strikethrough />} active={marks?.strike} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleStrike().run())} />
        <ToolbarButton label="Superscript" icon={<Superscript />} active={marks?.superscript} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleSuperscript().run())} />
        <ToolbarButton label="Heading" icon={<Heading />} active={marks?.heading} disabled={bodyToolsDisabled} onClick={run((e) => e.chain().focus().toggleHeading({ level: BODY_HEADING_LEVEL }).run())} />
      </ToolbarGroup>
      <ToolbarSeparator />

      <ToolbarGroup aria-label="Links and lists">
        <LinkPopover editor={editor} active={!!marks?.link} disabled={markToolsDisabled} />
        <ToolbarButton label="Bullet list" icon={<List />} active={marks?.bulletList} disabled={bodyToolsDisabled} onClick={run((e) => e.chain().focus().toggleBulletList().run())} />
        <ToolbarButton label="Numbered list" icon={<ListOrdered />} active={marks?.orderedList} disabled={bodyToolsDisabled} onClick={run((e) => e.chain().focus().toggleOrderedList().run())} />
      </ToolbarGroup>
      <ToolbarSeparator />

      <ToolbarGroup aria-label="Blocks">
        <ToolbarButton label="Spoiler" icon={<EyeOff />} active={marks?.spoiler} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleSpoiler().run())} />
        <ToolbarButton label="Quote" icon={<Quote />} active={marks?.blockquote} disabled={bodyToolsDisabled} onClick={run((e) => e.chain().focus().toggleBlockquote().run())} />
        <ToolbarButton label="Code" icon={<Code />} active={marks?.code} disabled={markToolsDisabled} onClick={run((e) => e.chain().focus().toggleCode().run())} />
        <ToolbarButton label="Code block" icon={<SquareCode />} active={marks?.codeBlock} disabled={bodyToolsDisabled} onClick={run((e) => e.chain().focus().toggleCodeBlock().run())} />
        <ToolbarButton
          label="Table"
          icon={<TableIcon />}
          active={marks?.table}
          disabled={bodyToolsDisabled || !!marks?.table}
          onClick={run((e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
        />
      </ToolbarGroup>
    </Toolbar>
  );

  const isSheet = layout === "sheet";
  const overLimit = body.length > POST_LIMITS.bodyMax;

  const fields = (
    <>
      {header}
      {/* A textarea so long titles wrap like the published title; it stays one
          logical line (Enter moves to the body, pasted line breaks become spaces). */}
      <textarea
        ref={titleEl}
        rows={1}
        id={`${id}-title`}
        value={title}
        onChange={(e) => {
          const value = e.target.value.replace(/\s*[\r\n]+\s*/g, " ");
          latestTitle.current = value;
          setTitle(value);
        }}
        onFocus={() => setFocused("title")}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            editor?.commands.focus("start");
          }
        }}
        placeholder={titlePlaceholder}
        aria-label="Post title"
        maxLength={POST_LIMITS.titleMax}
        autoFocus={autoFocus}
        disabled={disabled}
        className={cn(
          "field-sizing-content w-full resize-none overflow-hidden break-words bg-transparent font-display font-semibold leading-snug tracking-tight text-fg outline-none placeholder:text-fg-subtle disabled:opacity-60",
          isSheet ? "text-2xl" : "text-xl"
        )}
      />
      <EditorContent
        editor={editor}
        className={cn(
          "rich-text rich-text-editor cursor-text text-[15px] leading-relaxed sm:text-base",
          isSheet ? "min-h-48 flex-1" : "min-h-20",
          disabled && "opacity-60"
        )}
        onClick={() => {
          if (editor && !editor.isFocused) editor.commands.focus();
        }}
      />
      {media && (
        <MediaDraftEditor
          media={media}
          onChange={changeMedia}
          onUpdatePhotos={(update) =>
            setMedia((prev) => (prev?.kind === "photos" ? { kind: "photos", photos: update(prev.photos) } : prev))
          }
          onAddPhotos={() => photoInput.current?.click()}
          onRetryPhoto={retryPhoto}
          disabled={disabled}
          autoFocusLink={linkJustAdded}
        />
      )}
      {marks?.table && !disabled && editor && <TableTools editor={editor} />}
      {bodyError && <InlineAlert tone="danger">{bodyError}</InlineAlert>}
      {uploadNotices.map(({ kind, text }) => (
        <InlineAlert key={kind}>{text}</InlineAlert>
      ))}
    </>
  );

  const toolbarRow = (
    // When the toolbar wraps (desktop), the counter sits beside its last line, never over a button.
    <div className={cn("flex items-end gap-2", isSheet ? "border-t border-line px-2 py-1.5 pb-safe" : "border-t border-line pt-2")}>
      {toolbar}
      <CharCount
        count={body.length}
        max={POST_LIMITS.bodyMax}
        className={cn("shrink-0 pr-1 leading-10 md:leading-9", overLimit && "text-danger")}
      />
    </div>
  );

  return (
    <div data-slot="post-editor" data-focus={focused ?? undefined} className={cn("flex flex-col", isSheet ? "min-h-0 flex-1" : "gap-3", className)}>
      {/* Always the same element: another one would rebuild the fields and lose the cursor when a phone turns (#368). */}
      <div className={isSheet ? "flex flex-1 flex-col gap-4 overflow-y-auto p-4" : "contents"}>{fields}</div>
      {toolbarRow}

      <input
        ref={photoInput}
        type="file"
        accept={MEDIA_LIMITS.photoTypes.join(",")}
        multiple
        hidden
        onChange={(e) => {
          addPhotos(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={videoInput}
        type="file"
        accept={MEDIA_LIMITS.videoTypes.join(",")}
        hidden
        onChange={(e) => {
          setVideo(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Row/column controls shown while the cursor is inside a table. */
function TableTools({ editor }: { editor: Editor }) {
  const action = (label: string, fn: () => boolean) => (
    <Button
      type="button"
      variant="soft"
      size="xs"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => fn()}
    >
      {label}
    </Button>
  );
  return (
    <div role="group" aria-label="Table" className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs font-semibold text-fg-muted">Table</span>
      {action("+ Row", () => editor.chain().focus().addRowAfter().run())}
      {action("+ Column", () => editor.chain().focus().addColumnAfter().run())}
      {action("− Row", () => editor.chain().focus().deleteRow().run())}
      {action("− Column", () => editor.chain().focus().deleteColumn().run())}
      <Button
        type="button"
        variant="danger"
        size="xs"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().deleteTable().run()}
      >
        Delete table
      </Button>
    </div>
  );
}

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Alert, Pressable, View } from "react-native";
import { router, useIsFocused, usePreventRemove } from "expo-router";
import { MessageCircle, Send, X } from "lucide-react-native";
import type { DraftChanged } from "@aresocial/shared/client-key";
import type { CommentData } from "@aresocial/shared/comments";
import { DISCARD_LABEL, DISCARD_QUESTIONS, KEEP_EDITING_LABEL } from "@aresocial/shared/composer";
import { handleLabel } from "@aresocial/shared/format";
import { commentDoc, toCommentDoc } from "@aresocial/shared/rich-text/comment";
import { toPlainText } from "@aresocial/shared/rich-text/plain-text";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { readEditor, SIMPLIFIED_NOTICE, splitForEditor, type EditorRead } from "@aresocial/shared/rich-text/editor";
import { COMMENT_LIMITS } from "@aresocial/shared/validations/post";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { useRichTextEditor } from "@/components/editor/use-rich-text-editor";
import { InlineAlert, Text } from "@/components/ui";
import { useAddComment, useEditComment } from "@/hooks/use-comments";
import { useAnnounceCharCount } from "@/lib/announce";
import { useHoldUpdate } from "@/lib/app-update";
import { commentDraftKey, sameText, useCommentDraft, useCommentDrafts } from "@/providers/comment-drafts";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

export type ComposerMode = { kind: "new" } | { kind: "reply"; parent: CommentData } | { kind: "edit"; comment: CommentData };

/** About five lines of text; past that the field scrolls inside itself. */
const FIELD_MAX_HEIGHT = 5 * 24;

/** The editor's document reduced to what comments allow, with its plain-text length. */
function asComment(read: EditorRead): { content: RichTextDoc | null; length: number; error: string | null } {
  if (read.error !== null) return { content: null, length: 0, error: read.error.replace("Post content", "Comment") };
  const content = read.content ? toCommentDoc(read.content) : null;
  return { content, length: toPlainText(content).length, error: null };
}

const NO_TEXT: RichTextDoc = { type: "doc", content: [] };
/** Leaving and switching never wait longer than this for the native field. */
const SAVE_WAIT_MS = 500;

export type CommentBarHandle = {
  /** Keeps what is written, down to the last word, before the bar is replaced. Never fails. */
  save: () => Promise<void>;
};

type CommentBarProps = {
  ref?: Ref<CommentBarHandle>;
  postId: string;
  mode: ComposerMode;
  onCancel: () => void;
  onSent: (comment: CommentData) => void;
  /** An earlier try had posted it, without the latest changes (#369): go on editing that comment. */
  onSavedBefore: (comment: CommentData) => void;
};

/**
 * The comment bar (#178, #156): new comments, replies ("Replying to
 * u/name") and edits ("Editing comment") in one place, written in the
 * native rich-text field with the post editor's formatting minus headings.
 * The post screen keeps it on top of the keyboard. The field grows to about
 * five lines, then scrolls; while writing, the formatting tools and the
 * 300-character counter show under it. Guests see "Log in to comment",
 * which opens sign-in.
 *
 * What is written is kept as a draft until it's sent or discarded (#428).
 */
export function CommentBar(props: CommentBarProps) {
  const { postId, mode, onSent, onSavedBefore } = props;
  const { colors } = useTheme();
  const { status } = useSession();
  // The screen keys the bar by mode, so all of this belongs to one draft.
  const draftKey = commentDraftKey(postId, mode.kind === "reply" ? { replyTo: mode.parent.id } : mode.kind === "edit" ? { edit: mode.comment.id } : {});
  const { draft, revision, by } = useCommentDraft(draftKey);
  const [me] = useState(() => ({}));
  const [first] = useState(revision);
  // The native field isn't controlled: text changed elsewhere (sent, or written
  // in another copy of this post) opens a new field.
  const [loaded, setLoaded] = useState(revision);
  if (by !== me && revision !== loaded) setLoaded(revision);

  const [sent, setSent] = useState<(CommentData & DraftChanged) | null>(null);
  const reported = useRef<CommentData | null>(null);
  const sending = !!draft?.sending;
  const add = useAddComment(postId);
  const edit = useEditComment(postId);
  // Done once the draft is gone. It stays when more was typed meanwhile.
  useEffect(() => {
    if (!sent || sending || reported.current === sent) return;
    reported.current = sent;
    if (sent.draftChanged) onSavedBefore(sent);
    else if (!draft) onSent(sent);
  }, [sent, sending, draft, onSent, onSavedBefore]);

  if (status !== "signed-in") {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/login")}
        className="m-3 h-12 flex-row items-center gap-3 rounded-control border border-line bg-surface-2 px-4"
      >
        <MessageCircle size={20} color={colors["tint-text"]} />
        <Text className="font-body text-[15px] text-fg-muted">Log in to comment</Text>
      </Pressable>
    );
  }

  const submit = (content: RichTextDoc, clientKey: string) => {
    if (mode.kind === "edit") edit.mutate({ id: mode.comment.id, content }, { onSuccess: setSent });
    else add.mutate({ content, parentCommentId: mode.kind === "reply" ? mode.parent.id : undefined, clientKey }, { onSuccess: setSent });
  };
  return <CommentField key={loaded} {...props} draftKey={draftKey} me={me} submit={submit} focusOnOpen={mode.kind !== "new" && loaded === first} />;
}

function CommentField({
  ref,
  mode,
  onCancel,
  draftKey,
  me,
  submit,
  focusOnOpen,
}: CommentBarProps & { draftKey: string; me: object; submit: (content: RichTextDoc, clientKey: string) => void; focusOnOpen: boolean }) {
  const { colors } = useTheme();
  const drafts = useCommentDrafts();
  const { draft } = useCommentDraft(draftKey);
  const inFront = useIsFocused();
  // Older Markdown comments open converted (#156).
  const [saved] = useState(() => (mode.kind === "edit" ? toCommentDoc(commentDoc(mode.comment)) : null));
  // The saved comment as the editor reads it, to tell whether an edit changed anything.
  const [unchanged] = useState(() => asComment(readEditor(splitForEditor(saved))).content);
  const [initial] = useState(() => draft?.content ?? saved);
  const editor = useRichTextEditor(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const error = problem ?? draft?.error ?? null;
  const pending = !!draft?.sending;
  const max = COMMENT_LIMITS.bodyMax;
  const now = asComment(editor.read);
  // While typing, `now` is a pause behind; Send reads the field itself.
  const canSend = !pending && (editor.typing || (!now.error && now.length > 0 && now.length <= max));

  // Replying or editing focuses the bar.
  useEffect(() => {
    if (focusOnOpen) editor.focusBody();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the bar opens.
  }, []);

  /* ── The draft (#428) ────────────────────────────────────────────── */

  // A field also reports changes as it loads. Only the user's own count.
  const touched = editor.focused !== null;
  const typing = touched && editor.typing;
  // Kept while the post is open, but not through an update of the app (#432).
  useHoldUpdate(inFront && (typing || !!draft));
  const keep = (read: EditorRead) => {
    const { content, length, error: unreadable } = asComment(read);
    // What can't be read leaves the last text that could.
    if (!touched || unreadable) return;
    if (mode.kind === "edit") drafts.save(draftKey, sameText(content, unchanged) ? null : (content ?? NO_TEXT), me);
    else drafts.save(draftKey, length > 0 ? content : null, me);
  };
  const save = async () => {
    // Already read, but the effect that keeps it may not have run yet.
    if (!typing) return keep(editor.read);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), SAVE_WAIT_MS);
    });
    const read = await Promise.race([editor.flush().catch(() => null), waited]);
    clearTimeout(timer);
    if (read) keep(read);
  };
  useImperativeHandle(ref, () => ({ save }));

  useEffect(() => {
    if (!typing) keep(editor.read);
    drafts.typing(draftKey, typing);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when the text was read, not on every render.
  }, [drafts, draftKey, editor.read, typing]);
  useEffect(() => () => drafts.typing(draftKey, false), [drafts, draftKey]);
  // An error shows here only while the post is in front.
  useEffect(() => (inFront ? drafts.show(draftKey) : undefined), [drafts, draftKey, inFront]);
  // The field can't be read any more once the screen is gone: first the last words, then back.
  usePreventRemove(typing, ({ repeat }) => void save().then(repeat));

  const send = async () => {
    if (pending) return;
    // The field may still be waiting for a typing pause: read it now.
    const latest = await editor.flush().catch(() => null);
    if (!latest) return setProblem("Couldn't read your comment. Try again.");
    const read = asComment(latest);
    // Sent meanwhile, by a second tap.
    if (drafts.slot(draftKey).draft?.sending) return;
    if (read.error) return setProblem(read.error);
    if (!read.content || read.length === 0) return;
    if (read.length > max) return setProblem(`Comments can be at most ${max} characters.`);
    setProblem(null);
    drafts.save(draftKey, read.content, me);
    submit(read.content, drafts.sending(draftKey, read.content));
  };
  const cancel = async () => {
    await save();
    const current = drafts.slot(draftKey).draft;
    const close = () => {
      editor.blur();
      onCancel();
    };
    // On its way: it can't be taken back, and a failure keeps it.
    if (current?.sending) return close();
    const discard = () => {
      drafts.clear(draftKey);
      close();
    };
    if (!current?.content) return discard();
    const { title, message } = DISCARD_QUESTIONS[mode.kind === "edit" ? "edit" : "reply"];
    Alert.alert(title, message, [
      { text: KEEP_EDITING_LABEL, style: "cancel" },
      { text: DISCARD_LABEL, style: "destructive", onPress: discard },
    ]);
  };

  const context = mode.kind === "reply" ? `Replying to ${handleLabel(mode.parent.authorHandle, mode.parent.authorUsername)}` : mode.kind === "edit" ? "Editing comment" : null;
  const over = now.length > max;
  useAnnounceCharCount(now.length, max);
  const writing = !!editor.focused || now.length > 0;

  return (
    <View className="gap-2 border-t border-line bg-surface px-3 pb-1 pt-2">
      {context && (
        <View className="flex-row items-center gap-2">
          <Text className="flex-1 font-body-semibold text-sm text-fg-muted" numberOfLines={1}>
            {context}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={() => void cancel()} hitSlop={8} className="size-7 items-center justify-center rounded-full active:bg-surface-2">
            <X size={16} color={colors["fg-muted"]} />
          </Pressable>
        </View>
      )}
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      {editor.read.simplified && <InlineAlert announce>{SIMPLIFIED_NOTICE}</InlineAlert>}
      <View className="flex-row items-end gap-2">
        <View className={over ? "flex-1 rounded-control border border-danger bg-surface-2 px-3.5 py-2.5" : "flex-1 rounded-control border border-transparent bg-surface-2 px-3.5 py-2.5"}>
          <RichTextEditor
            editor={editor}
            placeholder={mode.kind === "reply" ? "Write a reply…" : "Add a comment…"}
            label={mode.kind === "reply" ? "Reply" : mode.kind === "edit" ? "Edit comment" : "Comment"}
            minHeight={24}
            maxHeight={FIELD_MAX_HEIGHT}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mode.kind === "edit" ? "Save changes" : "Send comment"}
          accessibilityState={{ disabled: !canSend, busy: pending }}
          disabled={!canSend}
          onPress={() => void send()}
          className={canSend ? "size-11 items-center justify-center rounded-full bg-tint" : "size-11 items-center justify-center rounded-full bg-surface-2"}
        >
          <Send size={18} color={canSend ? colors["tint-fg"] : colors["fg-subtle"]} />
        </Pressable>
      </View>
      {writing && (
        <View className="flex-row items-center">
          <View className="flex-1">
            <EditorToolbar editor={editor} headings={false} disabled={pending} />
          </View>
          <Text className={over ? "pl-2 text-xs text-danger" : "pl-2 text-xs text-fg-subtle"}>
            {now.length}/{max}
          </Text>
        </View>
      )}
    </View>
  );
}

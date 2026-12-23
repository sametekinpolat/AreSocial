import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { MessageCircle, Send, X } from "lucide-react-native";
import type { CommentData } from "@aresocial/shared/comments";
import { handleLabel } from "@aresocial/shared/format";
import { commentDoc, toCommentDoc } from "@aresocial/shared/rich-text/comment";
import { toPlainText } from "@aresocial/shared/rich-text/plain-text";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { SIMPLIFIED_NOTICE, type EditorRead } from "@aresocial/shared/rich-text/editor";
import { COMMENT_LIMITS } from "@aresocial/shared/validations/post";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { useRichTextEditor } from "@/components/editor/use-rich-text-editor";
import { InlineAlert, Text } from "@/components/ui";
import { useAddComment, useEditComment } from "@/hooks/use-comments";
import { errorMessage } from "@/lib/errors";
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

/**
 * The comment bar (#178, #156): new comments, replies ("Replying to
 * u/name") and edits ("Editing comment") in one place, written in the
 * native rich-text field with the post editor's formatting minus headings.
 * The post screen keeps it on top of the keyboard. The field grows to about
 * five lines, then scrolls; while writing, the formatting tools and the
 * 300-character counter show under it. Guests see "Log in to comment",
 * which opens sign-in.
 */
export function CommentBar({
  postId,
  mode,
  onCancel,
  onSent,
}: {
  postId: string;
  mode: ComposerMode;
  onCancel: () => void;
  onSent: (comment: CommentData) => void;
}) {
  const { colors } = useTheme();
  const { status } = useSession();
  // Remounted per mode (the screen keys it), so editing starts from the
  // comment. Older Markdown comments open converted (#156).
  const initial = useMemo(() => (mode.kind === "edit" ? toCommentDoc(commentDoc(mode.comment)) : null), [mode]);
  const editor = useRichTextEditor(initial);
  const [error, setError] = useState<string | null>(null);
  const add = useAddComment(postId);
  const edit = useEditComment(postId);
  const pending = add.isPending || edit.isPending;
  const max = COMMENT_LIMITS.bodyMax;
  const now = asComment(editor.read);
  // While typing, `now` is a pause behind; Send reads the field itself.
  const canSend = !pending && (editor.typing || (!now.error && now.length > 0 && now.length <= max));

  // Replying or editing focuses the bar.
  useEffect(() => {
    if (mode.kind !== "new") editor.focusBody();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mode; the bar is remounted when it changes.
  }, [mode.kind]);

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

  const send = async () => {
    if (pending) return;
    // The field may still be waiting for a typing pause: read it now.
    const read = asComment(await editor.flush());
    if (read.error) return setError(read.error);
    if (!read.content || read.length === 0) return;
    if (read.length > max) return setError(`Comments can be at most ${max} characters.`);
    setError(null);
    const done = (comment: CommentData) => {
      editor.blur();
      editor.reset(null);
      onSent(comment);
    };
    const failed = (e: unknown) => setError(errorMessage(e));
    if (mode.kind === "edit") edit.mutate({ id: mode.comment.id, content: read.content }, { onSuccess: done, onError: failed });
    else add.mutate({ content: read.content, parentCommentId: mode.kind === "reply" ? mode.parent.id : undefined }, { onSuccess: done, onError: failed });
  };
  const cancel = () => {
    editor.blur();
    editor.reset(null);
    setError(null);
    onCancel();
  };

  const context = mode.kind === "reply" ? `Replying to ${handleLabel(mode.parent.authorHandle, mode.parent.authorUsername)}` : mode.kind === "edit" ? "Editing comment" : null;
  const over = now.length > max;
  const writing = !!editor.focused || now.length > 0;

  return (
    <View className="gap-2 border-t border-line bg-surface px-3 pb-1 pt-2">
      {context && (
        <View className="flex-row items-center gap-2">
          <Text className="flex-1 font-body-semibold text-sm text-fg-muted" numberOfLines={1}>
            {context}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={cancel} hitSlop={8} className="size-7 items-center justify-center rounded-full active:bg-surface-2">
            <X size={16} color={colors["fg-muted"]} />
          </Pressable>
        </View>
      )}
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      {editor.read.simplified && <InlineAlert>{SIMPLIFIED_NOTICE}</InlineAlert>}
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
          <Text accessibilityLiveRegion="polite" className={over ? "pl-2 text-xs text-danger" : "pl-2 text-xs text-fg-subtle"}>
            {now.length}/{max}
          </Text>
        </View>
      )}
    </View>
  );
}

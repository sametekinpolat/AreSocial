import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, TextInput, View } from "react-native";
import { router } from "expo-router";
import { MessageCircle, Send, X } from "lucide-react-native";
import type { CommentData } from "@aresocial/shared/comments";
import { handleLabel } from "@aresocial/shared/format";
import { COMMENT_LIMITS } from "@aresocial/shared/validations/post";
import { InlineAlert, Input, Text } from "@/components/ui";
import { useAddComment, useEditComment } from "@/hooks/use-comments";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

export type ComposerMode = { kind: "new" } | { kind: "reply"; parent: CommentData } | { kind: "edit"; comment: CommentData };

/**
 * The comment bar above the keyboard (#178): new comments, replies
 * ("Replying to u/name") and edits ("Editing comment") in one place. Grows
 * with the text up to a few lines; counts characters near the limit like
 * the web. Guests see "Log in to comment", which opens sign-in.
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
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  // Remounted per mode (the screen keys it), so editing starts from the comment's text.
  const [body, setBody] = useState(mode.kind === "edit" ? (mode.comment.body ?? "") : "");
  const [error, setError] = useState<string | null>(null);
  const add = useAddComment(postId);
  const edit = useEditComment(postId);
  const pending = add.isPending || edit.isPending;
  const max = COMMENT_LIMITS.bodyMax;

  // Replying or editing focuses the bar.
  useEffect(() => {
    if (mode.kind !== "new") input.current?.focus();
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

  const text = body.trim();
  const send = () => {
    if (!text || pending) return;
    setError(null);
    const done = (comment: CommentData) => {
      setBody("");
      input.current?.blur();
      onSent(comment);
    };
    const failed = (e: unknown) => setError(errorMessage(e));
    if (mode.kind === "edit") edit.mutate({ id: mode.comment.id, body: text }, { onSuccess: done, onError: failed });
    else add.mutate({ body: text, parentCommentId: mode.kind === "reply" ? mode.parent.id : undefined }, { onSuccess: done, onError: failed });
  };
  const cancel = () => {
    setBody("");
    setError(null);
    input.current?.blur();
    onCancel();
  };

  const context = mode.kind === "reply" ? `Replying to ${handleLabel(mode.parent.authorHandle, mode.parent.authorUsername)}` : mode.kind === "edit" ? "Editing comment" : null;

  return (
    <View className="gap-2 border-t border-line bg-surface px-3 pb-2 pt-2">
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
      <View className="flex-row items-end gap-2">
        <Input
          ref={input}
          value={body}
          onChangeText={setBody}
          placeholder={mode.kind === "reply" ? "Write a reply…" : "Add a comment…"}
          accessibilityLabel={mode.kind === "reply" ? "Reply" : mode.kind === "edit" ? "Edit comment" : "Comment"}
          multiline
          maxLength={max}
          editable={!pending}
          textAlignVertical="top"
          className="h-auto max-h-32 min-h-11 flex-1 py-2.5"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mode.kind === "edit" ? "Save changes" : "Send comment"}
          accessibilityState={{ disabled: !text || pending, busy: pending }}
          disabled={!text || pending}
          onPress={send}
          className={text && !pending ? "size-11 items-center justify-center rounded-full bg-tint" : "size-11 items-center justify-center rounded-full bg-surface-2"}
        >
          <Send size={18} color={text && !pending ? colors["tint-fg"] : colors["fg-subtle"]} />
        </Pressable>
      </View>
      {body.length > max * 0.8 && (
        <Text accessibilityLiveRegion="polite" className={body.length >= max ? "self-end text-xs text-danger" : "self-end text-xs text-fg-subtle"}>
          {body.length.toLocaleString()} / {max.toLocaleString()}
        </Text>
      )}
    </View>
  );
}

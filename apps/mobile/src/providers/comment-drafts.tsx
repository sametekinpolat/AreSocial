import { createContext, useCallback, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { newClientKey } from "@aresocial/shared/client-key";
import { useSession } from "@/providers/session";

/**
 * Unsent comments (#428): what the comment bar holds for each new comment,
 * reply and edit, kept while the user replies to someone else or leaves the
 * post. In memory only, and only for the account that wrote them: another
 * account, or none, starts with a new store, which ignores answers to what
 * the last one sent.
 */
export type CommentDraft = {
  /** What was written; null when the text was removed again. */
  content: RichTextDoc | null;
  /** The text on its way to the server. */
  sending: RichTextDoc | null;
  /** Why the last try to send it failed. */
  error: string | null;
  /** Sent with every try, so a comment whose answer got lost isn't posted twice (#369). */
  clientKey: string;
};

/** `revision` goes up when the text changes, `by` is who changed it: that bar shows it already. */
type Slot = { draft: CommentDraft | null; revision: number; by: object | null };
const EMPTY: Slot = { draft: null, revision: 0, by: null };
const nothing = (): CommentDraft => ({ content: null, sending: null, error: null, clientKey: newClientKey() });

export const sameText = (a: RichTextDoc | null, b: RichTextDoc | null) => JSON.stringify(a) === JSON.stringify(b);

/** Where a draft belongs: the post's new comment, a reply to a comment, or an edit of one. */
export function commentDraftKey(postId: string, target: { replyTo?: string; edit?: string } = {}) {
  if (target.edit) return `${postId}:edit:${target.edit}`;
  return target.replyTo ? `${postId}:reply:${target.replyTo}` : `${postId}:new`;
}

function createDrafts() {
  const slots = new Map<string, Slot>();
  const listeners = new Set<() => void>();
  // Bars on the screen in front, by draft.
  const visible = new Map<string, number>();
  // Drafts with words their bar hasn't read yet, and those the server has accepted meanwhile.
  const typing = new Set<string>();
  const accepted = new Set<string>();

  const slot = (key: string) => slots.get(key) ?? EMPTY;
  const put = (key: string, next: Slot) => {
    slots.set(key, next);
    listeners.forEach((listener) => listener());
  };
  const patch = (key: string, change: Partial<CommentDraft>) => {
    const { draft, ...rest } = slot(key);
    put(key, { ...rest, draft: { ...nothing(), ...draft, ...change } });
  };
  const clear = (key: string) => {
    accepted.delete(key);
    put(key, { draft: null, revision: slot(key).revision + 1, by: null });
  };
  /** An accepted comment leaves the bar, unless more was typed while it was on its way. */
  const settle = (key: string) => {
    if (!accepted.has(key) || typing.has(key)) return;
    accepted.delete(key);
    const { draft } = slot(key);
    if (draft?.content && !sameText(draft.content, draft.sending)) patch(key, { sending: null, clientKey: newClientKey() });
    else clear(key);
  };

  return {
    slot,
    clear,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** The bar's text; null when there's nothing to keep. */
    save: (key: string, content: RichTextDoc | null, by: object) => {
      const { draft, revision } = slot(key);
      if (sameText(draft?.content ?? null, content)) return;
      const next = { ...nothing(), ...draft, content };
      put(key, { draft: content || next.sending ? next : null, revision: revision + 1, by });
    },
    typing: (key: string, yes: boolean) => {
      if (yes) return void typing.add(key);
      typing.delete(key);
      settle(key);
    },
    /** Returns the draft's key for the request. */
    sending: (key: string, content: RichTextDoc) => {
      patch(key, { content, sending: content, error: null });
      return slot(key).draft!.clientKey;
    },
    /** The text becomes an unsent edit of the comment its first try had saved (#369). */
    toEdit: (key: string, editKey: string) => {
      const { draft } = slot(key);
      // Sent by an account that has signed out.
      if (!draft?.sending) return;
      put(editKey, { draft: { ...nothing(), content: draft.content }, revision: slot(editKey).revision + 1, by: null });
      clear(key);
    },
    sent: (key: string) => {
      if (!slot(key).draft?.sending) return;
      accepted.add(key);
      settle(key);
    },
    /** Keeps the text with the reason. False when no bar on screen shows it. */
    failed: (key: string, error: string) => {
      // Sent by an account that has signed out: nothing to tell this one.
      if (!slot(key).draft?.sending) return true;
      patch(key, { sending: null, error });
      return visible.has(key);
    },
    /** A bar for this draft is on the screen in front, until the returned function is called. */
    show: (key: string) => {
      visible.set(key, (visible.get(key) ?? 0) + 1);
      return () => {
        const left = (visible.get(key) ?? 1) - 1;
        if (left > 0) visible.set(key, left);
        else visible.delete(key);
      };
    },
  };
}

type CommentDrafts = ReturnType<typeof createDrafts>;

const CommentDraftsContext = createContext<CommentDrafts | null>(null);

export function useCommentDrafts(): CommentDrafts {
  const drafts = useContext(CommentDraftsContext);
  if (!drafts) throw new Error("useCommentDrafts must be used inside <CommentDraftsProvider>");
  return drafts;
}

/** One draft, as it changes. */
export function useCommentDraft(key: string): Slot {
  const drafts = useCommentDrafts();
  return useSyncExternalStore(
    drafts.subscribe,
    useCallback(() => drafts.slot(key), [drafts, key])
  );
}

export function CommentDraftsProvider({ children }: { children: ReactNode }) {
  const userId = useSession().user?.id ?? null;
  const [held, setHeld] = useState(() => ({ userId, drafts: createDrafts() }));
  // During render, so no screen ever draws with the last account's drafts.
  if (held.userId !== userId) setHeld({ userId, drafts: createDrafts() });
  return <CommentDraftsContext.Provider value={held.drafts}>{children}</CommentDraftsContext.Provider>;
}

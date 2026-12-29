/**
 * The question before something written is thrown away, in the same words on
 * the web and in the app (#368).
 */
export const DISCARD_QUESTIONS = {
  post: { title: "Discard this post?", message: "What you wrote won't be saved." },
  comment: { title: "Discard this comment?", message: "What you wrote won't be saved." },
  reply: { title: "Discard this reply?", message: "What you wrote won't be saved." },
  /** Changes to a post or a comment that is already there. */
  edit: { title: "Discard your changes?", message: "Your edits won't be saved." },
} as const;

export type DiscardKind = keyof typeof DISCARD_QUESTIONS;

export const KEEP_EDITING_LABEL = "Keep editing";
export const DISCARD_LABEL = "Discard";

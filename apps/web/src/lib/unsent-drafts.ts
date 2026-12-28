/**
 * What someone wrote but hasn't sent (#368): posts, comments, and edits of
 * them. Kept for the account that wrote it while the tab is open, so a link,
 * Back or a closed box loses nothing. In memory only: nothing stays on the
 * device, like the app (#180, #428). Written only in the browser; on the
 * server the store is always empty.
 */
type Entry = { value: unknown; snapshot: string };
const drafts = new Map<string, Entry>();
const listeners = new Set<(key: string, snapshot: string) => void>();

/** Where a draft belongs. */
export const draftPlace = {
  home: "post:home",
  community: (id: string) => `post:community:${id}`,
  postEdit: (id: string) => `post:edit:${id}`,
  comment: (postId: string, parentId?: string) => (parentId ? `comment:reply:${parentId}` : `comment:new:${postId}`),
  commentEdit: (id: string) => `comment:edit:${id}`,
};

const keyOf = (userId: string, place: string) => `${userId}:${place}`;

/** The browser asks in its own words before a reload or a closed tab loses a draft. */
const warn = (event: BeforeUnloadEvent) => event.preventDefault();
function updateWarning() {
  // Only while needed: with this listener, some browsers don't cache the page for Back.
  if (drafts.size > 0) window.addEventListener("beforeunload", warn);
  else window.removeEventListener("beforeunload", warn);
}

export function keptDraft<T>(userId: string | null, place: string): T | null {
  return ((userId && drafts.get(keyOf(userId, place))?.value) || null) as T | null;
}

/** `snapshot` is the contents as text: it tells whether what was sent is still what is kept. */
export function keepDraft(userId: string | null, place: string, value: unknown, snapshot: string) {
  if (!userId) return;
  drafts.set(keyOf(userId, place), { value, snapshot });
  updateWarning();
}

export function dropDraft(userId: string | null, place: string) {
  if (!userId || !drafts.delete(keyOf(userId, place))) return;
  updateWarning();
}

/** Something was sent: its draft goes, unless more was written meanwhile, and a box that shows it is told. */
export function draftSent(userId: string | null, place: string, snapshot: string) {
  if (!userId) return;
  const key = keyOf(userId, place);
  if (drafts.get(key)?.snapshot === snapshot) dropDraft(userId, place);
  listeners.forEach((listener) => listener(key, snapshot));
}

export function onDraftSent(userId: string | null, place: string, listener: (snapshot: string) => void) {
  const own = (key: string, snapshot: string) => {
    if (userId && key === keyOf(userId, place)) listener(snapshot);
  };
  listeners.add(own);
  return () => void listeners.delete(own);
}

/** Forgets every draft that isn't this account's. */
export function keepDraftsOnlyOf(userId: string | null) {
  for (const key of [...drafts.keys()]) if (!userId || !key.startsWith(`${userId}:`)) drafts.delete(key);
  updateWarning();
}

/** Signing out leaves without the warning: it clears the drafts (#368). Returns how to turn it on again. */
export function leaveWithoutWarning() {
  window.removeEventListener("beforeunload", warn);
  return updateWarning;
}

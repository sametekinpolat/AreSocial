import type { ConversationSummary, DirectMessage, InboxResponse } from "./api";

/**
 * Joining a fresh page from the server with what a client already shows, after
 * a gap in the live stream (#377, #378). The web and the app both use it.
 */

type Position = Pick<DirectMessage, "id" | "createdAt">;

/** Before (negative) or after (positive), in the server's order: by time, then id. */
export function compareMessages(a: Position, b: Position): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
}

/** Both lists as one, oldest first. `fresh` wins, but a message that is gone here never comes back. */
export function mergeMessages(list: DirectMessage[], fresh: DirectMessage[]): DirectMessage[] {
  const byId = new Map(list.map((m) => [m.id, m]));
  for (const m of fresh) {
    const known = byId.get(m.id);
    if (!known || known.state === "visible") byId.set(m.id, m);
  }
  return [...byId.values()].sort(compareMessages);
}

/**
 * The waiting messages that aren't among the loaded ones yet (#369): an answer
 * can get lost although the message arrived, and then it's here already.
 */
export function stillUnsent<T extends { clientKey: string }>(unsent: T[], messages: DirectMessage[]): T[] {
  const arrived = new Set(messages.map((m) => m.clientKey));
  return unsent.filter((m) => !arrived.has(m.clientKey));
}

/**
 * Whether messages are missing between `synced` (the newest message with
 * nothing missing before it) and the newest page: more than a page came in.
 */
export function leavesHole(synced: Position | null, page: { messages: DirectMessage[]; nextCursor: string | null }): boolean {
  const oldest = page.messages[0];
  if (!oldest || !page.nextCursor) return false;
  return !synced || compareMessages(synced, oldest) < 0;
}

type InboxState = { list: ConversationSummary[]; cursor: string | null };

/** The inbox's first page, keeping the rows loaded further down. */
export function mergeInbox({ list, cursor }: InboxState, page: InboxResponse): InboxState {
  const fresh = { list: page.conversations, cursor: page.nextCursor };
  const last = page.conversations.at(-1);
  if (!last || !page.nextCursor) return fresh;
  // Every row moved: there may be more that did, below this page.
  const known = new Map(list.map((c) => [c.id, c.lastMessageAt]));
  if (page.conversations.every((c) => known.get(c.id) !== c.lastMessageAt)) return fresh;
  const ids = new Set(page.conversations.map((c) => c.id));
  const below = list.filter((c) => !ids.has(c.id) && c.lastMessageAt <= last.lastMessageAt);
  return below.length ? { list: [...page.conversations, ...below], cursor } : fresh;
}

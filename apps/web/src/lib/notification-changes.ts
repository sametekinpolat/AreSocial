import type { NotificationPage, SerializedNotification } from "@/lib/services/notifications";

/**
 * What the reader just did on the notifications page (#380), kept on top of
 * the server's list until the list includes it: a load that started before a
 * click can still show the item unread.
 */
type What =
  /** One notification: read, or its invite answered. */
  | { id: string; inviteStatus?: "ACCEPTED" | "REJECTED" }
  /** "Mark all read" up to this `createdAt`, including older ones not in the list. */
  | { upTo: string };
export type Change = What & { key: number; saved: boolean };

const covers = (change: Change, n: SerializedNotification) =>
  "upTo" in change ? n.createdAt <= change.upTo : n.id === change.id;

const answerOf = (change: Change) => ("id" in change ? change.inviteStatus : undefined);

/** The server's list with the reader's own changes on top. */
export function withChanges(page: NotificationPage, changes: Change[]): NotificationPage {
  if (!changes.length) return page;
  let readHere = 0;
  const items = page.items.map((n) => {
    const own = changes.filter((c) => covers(c, n));
    if (!own.length) return n;
    if (!n.isRead) readHere++;
    return { ...n, isRead: true, inviteStatus: own.map(answerOf).findLast(Boolean) ?? n.inviteStatus };
  });
  // After "Mark all read", only what's newer than it is left. A filter may hide some of that until the next load.
  const unread = changes.some((c) => "upTo" in c)
    ? items.filter((n) => !n.isRead).length
    : Math.max(0, page.unread - readHere);
  return { ...page, items, unread };
}

/**
 * The changes still needed on top of a newly loaded list. One is dropped when
 * the list includes it, or when it was saved before the load started
 * (`savedBefore`): the server's word is newer then.
 */
export function remainingChanges(changes: Change[], page: NotificationPage, savedBefore: ReadonlySet<number>): Change[] {
  return changes.filter((change) => {
    if (savedBefore.has(change.key)) return false;
    const answer = answerOf(change);
    return page.items.some((n) => covers(change, n) && (!n.isRead || (answer && n.inviteStatus !== answer)));
  });
}

/**
 * A fresh first batch with the older rows already shown kept under it (#475),
 * until the whole list has loaded again.
 */
export function withOlder(shown: NotificationPage, first: NotificationPage): NotificationPage {
  const last = first.items.at(-1);
  if (!last || !first.nextCursor) return first;
  const fresh = new Set(first.items.map((n) => n.id));
  const older = shown.items.filter((n) => n.createdAt <= last.createdAt && !fresh.has(n.id));
  return older.length ? { ...first, items: [...first.items, ...older], nextCursor: shown.nextCursor } : first;
}

/** How many unread notifications are newer than everything in the list before, to announce them. */
export function countNew(before: SerializedNotification[], after: SerializedNotification[]): number {
  const newest = before[0]?.createdAt ?? "";
  return after.filter((n) => !n.isRead && n.createdAt > newest).length;
}

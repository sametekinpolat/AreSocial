import { describe, expect, it } from "vitest";
import { countNew, remainingChanges, withChanges, withOlder, type Change } from "@/lib/notification-changes";
import type { NotificationPage, SerializedNotification } from "@/lib/services/notifications";

/** What the reader did stays on top of the server's list until it includes it (#380). */

const at = (minute: number) => new Date(Date.UTC(2026, 11, 25, 12, minute)).toISOString();
const row = (id: string, minute: number, extra: Partial<SerializedNotification> = {}) =>
  ({ id, createdAt: at(minute), isRead: false, inviteStatus: null, ...extra }) as SerializedNotification;
/** Newest first, like the server's list; `older` unread ones didn't fit in it. */
const page = (rows: SerializedNotification[], older = 0): NotificationPage => ({
  items: rows,
  unread: rows.filter((n) => !n.isRead).length + older,
  nextCursor: null,
  newest: rows[0]?.createdAt ?? null,
});
const read = (id: string, saved = false): Change => ({ key: 1, saved, id });
const all = (minute: number, saved = false): Change => ({ key: 2, saved, upTo: at(minute) });
const NONE = new Set<number>();

describe("withChanges", () => {
  it("shows one read and lowers the total, without counting it twice", () => {
    const shown = withChanges(page([row("b", 2), row("a", 1)], 80), [read("a"), { ...read("a"), key: 3 }]);
    expect(shown.items.map((n) => n.isRead)).toEqual([false, true]);
    expect(shown.unread).toBe(81);
    expect(withChanges(page([row("b", 2), row("a", 1, { isRead: true })]), [read("a")]).unread).toBe(1);
  });

  it("shows all read up to the newest one shown, also those not in the list, but nothing newer", () => {
    expect(withChanges(page([row("b", 2), row("a", 1)], 80), [all(2)]).unread).toBe(0);
    const later = withChanges(page([row("c", 3), row("b", 2), row("a", 1)], 80), [all(2)]);
    expect(later.items.map((n) => n.isRead)).toEqual([false, true, true]);
    expect(later.unread).toBe(1);
  });

  it("shows a report alert unread again when it moved up after 'Mark all read'", () => {
    expect(withChanges(page([row("reports", 5)]), [all(2)]).unread).toBe(1);
  });

  it("shows an answered invite as read, with the answer", () => {
    const [invite] = withChanges(page([row("i", 1, { inviteStatus: "PENDING" })]), [{ ...read("i", true), inviteStatus: "ACCEPTED" }, read("i")]).items;
    expect(invite).toMatchObject({ isRead: true, inviteStatus: "ACCEPTED" });
  });
});

describe("remainingChanges", () => {
  const old = page([row("a", 1, { inviteStatus: "PENDING" })]);

  it("keeps a change that a load from before it doesn't include, saved or not", () => {
    expect(remainingChanges([read("a"), all(2, true)], old, NONE)).toHaveLength(2);
    // The invite was read before it was answered.
    const answered: Change = { ...read("a", true), inviteStatus: "REJECTED" };
    expect(remainingChanges([answered], page([row("a", 1, { isRead: true, inviteStatus: "PENDING" })]), NONE)).toEqual([answered]);
  });

  it("drops it once the list includes it, so a message can make it unread again", () => {
    expect(remainingChanges([read("a"), all(1)], page([row("a", 1, { isRead: true })]), NONE)).toEqual([]);
  });

  it("drops it when the load started after it was saved: the server's word is newer", () => {
    expect(remainingChanges([read("a", true)], old, new Set([1]))).toEqual([]);
  });
});

describe("withOlder (#475)", () => {
  const ids = (p: NotificationPage) => p.items.map((n) => n.id).join("");
  const shown = { ...page([row("d", 4), row("c", 3), row("b", 2), row("a", 1)]), nextCursor: "after-a" };

  it("keeps the older rows under a fresh first batch, with their cursor", () => {
    const merged = withOlder(shown, { ...page([row("e", 5), row("d", 4)]), nextCursor: "after-d" });
    expect(ids(merged)).toBe("edcba");
    expect(merged.nextCursor).toBe("after-a");
  });

  it("shows a row that moved to the top once", () => {
    expect(ids(withOlder(shown, { ...page([row("a", 6), row("d", 4)]), nextCursor: "after-d" }))).toBe("adcb");
  });

  it("takes the batch alone when it's the whole list or nothing older was shown", () => {
    const whole = page([row("e", 5), row("d", 4)]);
    expect(withOlder(shown, whole)).toBe(whole);
    const first = { ...page([row("a", 1)]), nextCursor: "after-a" };
    expect(withOlder(shown, first)).toBe(first);
  });
});

describe("countNew", () => {
  it("counts unread ones newer than the list before, including one that moved up", () => {
    const before = [row("b", 2), row("a", 1)];
    expect(countNew(before, before)).toBe(0);
    expect(countNew(before, [row("a", 4), row("c", 3), row("d", 3, { isRead: true }), row("b", 2)])).toBe(2);
    expect(countNew([], [row("a", 1)])).toBe(1);
  });
});

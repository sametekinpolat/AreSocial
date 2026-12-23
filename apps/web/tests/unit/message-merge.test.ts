import { describe, expect, it } from "vitest";
import type { ConversationSummary, DirectMessage } from "@aresocial/shared/api";
import { compareMessages, leavesHole, mergeInbox, mergeMessages } from "@/lib/messages/merge";

/** Catching up after a gap in the live stream (#377). */

const at = (n: number) => new Date(Date.UTC(2026, 11, 23, 12, 0, n)).toISOString();
const message = (n: number, extra: Partial<DirectMessage> = {}): DirectMessage => ({
  id: `m-${String(n).padStart(3, "0")}`,
  conversationId: "c",
  senderId: "ada",
  body: `text ${n}`,
  state: "visible",
  createdAt: at(n),
  ...extra,
});
const ids = (list: { id: string }[]) => list.map((m) => m.id);

describe("mergeMessages", () => {
  it("adds missed messages in order, without repeating known ones", () => {
    const list = [message(1), message(2), message(5)];
    expect(ids(mergeMessages(list, [message(2), message(3), message(4), message(5)]))).toEqual([
      "m-001", "m-002", "m-003", "m-004", "m-005",
    ]);
  });

  it("takes a deletion from the server, and never brings a deleted text back", () => {
    const gone = message(1, { state: "deleted", body: null });
    expect(mergeMessages([message(1)], [gone])).toEqual([gone]);
    expect(mergeMessages([gone], [message(1)])).toEqual([gone]);
  });

  it("orders messages of the same moment by id, like the server", () => {
    expect(compareMessages(message(1, { id: "a" }), message(1, { id: "b" }))).toBeLessThan(0);
    expect(compareMessages(message(1), message(1))).toBe(0);
  });
});

describe("leavesHole", () => {
  const page = { messages: [message(10), message(11)], nextCursor: "older" };

  it("is a hole only when the page starts after the last message known to be complete", () => {
    expect(leavesHole(message(5), page)).toBe(true);
    expect(leavesHole(message(10), page)).toBe(false);
    expect(leavesHole(message(11), page)).toBe(false);
    expect(leavesHole(null, page)).toBe(true);
  });

  it("is never one when the page is the whole conversation", () => {
    expect(leavesHole(message(5), { ...page, nextCursor: null })).toBe(false);
    expect(leavesHole(null, { messages: [], nextCursor: null })).toBe(false);
  });
});

describe("mergeInbox", () => {
  const row = (id: string, n: number, unread = 0) => ({ id, lastMessageAt: at(n), unread }) as ConversationSummary;

  it("takes the first page and keeps the rows loaded below it", () => {
    const state = { list: [row("a", 9), row("b", 8), row("c", 3), row("d", 2)], cursor: "after-d" };
    const merged = mergeInbox(state, { conversations: [row("c", 10, 1), row("a", 9)], nextCursor: "after-a" });
    expect(merged.list.map((c) => [c.id, c.unread])).toEqual([["c", 1], ["a", 0], ["b", 0], ["d", 0]]);
    expect(merged.cursor).toBe("after-d");
  });

  it("drops rows the server no longer lists near the top", () => {
    const state = { list: [row("blocked", 9), row("a", 8), row("b", 2)], cursor: null };
    const merged = mergeInbox(state, { conversations: [row("a", 8)], nextCursor: "after-a" });
    expect(ids(merged.list)).toEqual(["a", "b"]);
    expect(merged.cursor).toBeNull();
  });

  it("starts over when it's the whole inbox, or when every row on the page moved", () => {
    const state = { list: [row("a", 2), row("b", 1)], cursor: "after-b" };
    const whole = { conversations: [row("a", 2)], nextCursor: null };
    expect(mergeInbox(state, whole)).toEqual({ list: whole.conversations, cursor: null });
    const moved = { conversations: [row("x", 9), row("y", 8)], nextCursor: "after-y" };
    expect(mergeInbox(state, moved)).toEqual({ list: moved.conversations, cursor: "after-y" });
  });
});

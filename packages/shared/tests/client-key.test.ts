import { describe, expect, it, vi } from "vitest";
import { ClientKeySchema, newClientKey } from "../src/client-key";
import { createApiClient, type FetchLike } from "../src/client";
import { addSentComment, commentList, type CommentData } from "../src/comments";
import { stillUnsent } from "../src/message-merge";
import type { DirectMessage } from "../src/api";

/** Safe retries (#369): the key every new post, comment, message and event is sent with. */

describe("newClientKey", () => {
  it("makes a different valid key each time", () => {
    const keys = Array.from({ length: 200 }, newClientKey);
    expect(new Set(keys).size).toBe(200);
    for (const key of keys) expect(ClientKeySchema.safeParse(key).success).toBe(true);
  });

  it("may be left out, but not be something else", () => {
    expect(ClientKeySchema.safeParse(undefined).success).toBe(true);
    expect(ClientKeySchema.safeParse("again").success).toBe(false);
  });
});

it("sends the key with a message, and no field without one", async () => {
  const bodies: unknown[] = [];
  const fetch: FetchLike = vi.fn(async (_url, init) => {
    bodies.push(JSON.parse(init.body!));
    return { status: 200, ok: true, json: async () => ({}) };
  });
  const session = { accessToken: "a", accessTokenExpiresAt: new Date(Date.now() + 900_000).toISOString(), refreshToken: "r" };
  const api = createApiClient({ baseUrl: "https://api.test/", tokens: { get: async () => session, set: async () => {}, clear: async () => {} }, fetch });
  const clientKey = newClientKey();
  await api.messages.send("u-2", "Hello", clientKey);
  await api.conversations.reply("c-1", "Hi", clientKey);
  await api.conversations.reply("c-1", "Hi");
  expect(bodies).toEqual([{ to: "u-2", body: "Hello", clientKey }, { body: "Hi", clientKey }, { body: "Hi" }]);
});

it("drops waiting messages that are loaded already", () => {
  const [a, b] = [{ clientKey: "a" }, { clientKey: "b" }];
  const loaded = { id: "m1", clientKey: "a" } as DirectMessage;
  const fromSomeoneElse = { id: "m2" } as DirectMessage;
  expect(stillUnsent([a, b], [loaded, fromSomeoneElse])).toEqual([b]);
  expect(stillUnsent([a, b], [])).toEqual([a, b]);
});

it("adds a sent comment once, also when it was loaded meanwhile", () => {
  const comment = (id: string, extra: Partial<CommentData> = {}) =>
    ({ id, parentCommentId: null, body: id, replyCount: 0, createdAt: "2026-12-01T10:00:00.000Z", ...extra }) as CommentData;
  const list = commentList({ items: [comment("a", { replyCount: 1 }), comment("b", { parentCommentId: "a" })], nextCursor: null });
  const again = addSentComment(list, comment("b", { parentCommentId: "a", body: "edited" }));
  expect(again.items.map((c) => [c.id, c.body, c.replyCount])).toEqual([["a", "a", 1], ["b", "edited", 0]]);
  expect(again.sent).toEqual([]);
  const fresh = addSentComment(list, comment("c", { parentCommentId: "a" }));
  expect(fresh.items.find((c) => c.id === "a")!.replyCount).toBe(2);
  expect(fresh.sent).toEqual(["c"]);
});

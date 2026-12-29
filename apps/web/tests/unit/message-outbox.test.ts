import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DirectMessage } from "@aresocial/shared/api";
import { NETWORK_MESSAGE } from "@aresocial/shared/request-errors";
import { claimOutbox, keepTyped, messageSender, outboxOf, removeUnsent, retryUnsent, SendError, sendMessage, takeSent, takeTyped } from "@/lib/messages/outbox";

/** Messages on their way (#383): in order, one at a time per person, each settled by its own answer. */

const stored = (body: string): DirectMessage => ({
  id: `id-${body}`,
  conversationId: "c1",
  senderId: "me",
  body,
  createdAt: "2026-12-23T10:00:00.000Z",
  state: "visible",
});

/** Sends that wait until the test answers them. */
function server() {
  const asked: { body: string; answer: (message: DirectMessage | null) => void; lose: () => void }[] = [];
  const deliver = (body: string) =>
    new Promise<DirectMessage>((resolve, reject) =>
      asked.push({
        body,
        answer: (message) => (message ? resolve(message) : reject(new SendError("Refused"))),
        lose: () => reject(new SendError(NETWORK_MESSAGE)),
      })
    );
  const nth = async (n: number) => {
    await vi.waitFor(() => expect(asked.length).toBeGreaterThan(n));
    return asked[n]!;
  };
  return { asked, deliver, nth };
}
const unsent = (to = "deniz") => outboxOf(to).unsent.map((m) => [m.body, m.error !== null]);
const settled = (expected: [string, boolean][]) => vi.waitFor(() => expect(unsent()).toEqual(expected));

let account = 0;
beforeEach(() => claimOutbox(`account-${++account}`));

describe("message outbox", () => {
  it("sends one at a time per person, in order", async () => {
    const { asked, deliver, nth } = server();
    sendMessage("deniz", "one", deliver);
    sendMessage("deniz", "two", deliver);
    sendMessage("ece", "hello", deliver);
    await nth(1);
    expect(asked.map((a) => a.body)).toEqual(["one", "hello"]);
    asked[0]!.answer(stored("one"));
    expect((await nth(2)).body).toBe("two");
    expect(unsent()).toEqual([["two", false]]);
  });

  it("marks only the message that was refused, and goes on", async () => {
    const { deliver, nth } = server();
    for (const body of ["one", "two", "three"]) sendMessage("deniz", body, deliver);
    (await nth(0)).answer(null);
    (await nth(1)).answer(null);
    (await nth(2)).answer(stored("three"));
    await settled([["one", true], ["two", true]]);
    expect(outboxOf("deniz").sent.map((m) => m.body)).toEqual(["three"]);
  });

  it("holds a lost message and those behind it until the connection returns, in order (#539)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    const { asked, deliver, nth } = server();
    sendMessage("deniz", "one", deliver);
    sendMessage("deniz", "two", deliver);
    (await nth(0)).lose();
    await vi.waitFor(() => expect(messageSender.waiting().size).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(asked).toHaveLength(1);
    messageSender.wake();
    (await nth(1)).answer(stored("one"));
    (await nth(2)).answer(stored("two"));
    await settled([]);
    expect(asked.map((a) => a.body)).toEqual(["one", "one", "two"]);
    vi.unstubAllGlobals();
  });

  it("goes on with the next when a waiting message is removed (#539)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    const { asked, deliver, nth } = server();
    sendMessage("deniz", "one", deliver);
    sendMessage("deniz", "two", deliver);
    (await nth(0)).lose();
    await vi.waitFor(() => expect(messageSender.waiting().size).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    removeUnsent("deniz", outboxOf("deniz").unsent[0]!.clientKey);
    (await nth(1)).answer(stored("two"));
    await settled([]);
    expect(asked.map((a) => a.body)).toEqual(["one", "two"]);
    vi.unstubAllGlobals();
  });

  it("keeps a message's key when it is retried, and gives the same words a new one when they're written again (#369)", async () => {
    const keys: string[] = [];
    const deliver = async (_: string, clientKey: string) => {
      keys.push(clientKey);
      throw new SendError("Refused");
    };
    sendMessage("deniz", "one", deliver);
    await settled([["one", true]]);
    retryUnsent("deniz", outboxOf("deniz").unsent[0]!, deliver);
    sendMessage("deniz", "one", deliver);
    await vi.waitFor(() => expect(keys).toHaveLength(3));
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("retries several in a row at the end, and removes one", async () => {
    const { asked, deliver, nth } = server();
    for (const body of ["one", "two", "three"]) sendMessage("deniz", body, deliver);
    for (const n of [0, 1, 2]) (await nth(n)).answer(null);
    await settled([["one", true], ["two", true], ["three", true]]);
    const [one, two, three] = outboxOf("deniz").unsent;
    retryUnsent("deniz", one!, deliver);
    retryUnsent("deniz", one!, deliver); // A double click sends it once.
    retryUnsent("deniz", two!, deliver);
    removeUnsent("deniz", three!.clientKey);
    expect(unsent()).toEqual([["one", false], ["two", false]]);
    (await nth(3)).answer(stored("one"));
    (await nth(4)).answer(null);
    await settled([["two", true]]);
    expect(asked.slice(3).map((a) => a.body)).toEqual(["one", "two"]);
  });

  it("hands over what arrived before and after the conversation opens, once", async () => {
    const { deliver, nth } = server();
    sendMessage("deniz", "one", deliver);
    sendMessage("deniz", "two", deliver);
    (await nth(0)).answer(stored("one"));
    await settled([["two", false]]);
    const got: string[] = [];
    const stop = takeSent("deniz", (messages) => got.push(...messages.map((m) => m.body!)));
    (await nth(1)).answer(stored("two"));
    await settled([]);
    expect(got).toEqual(["one", "two"]);
    expect(outboxOf("deniz").sent).toEqual([]);
    stop();
  });

  it("keeps what was being typed only when the new conversation moves, once and for one account (#539)", async () => {
    const { deliver, nth } = server();
    sendMessage("deniz", "one", deliver);
    keepTyped("deniz", "half a sent");
    expect(takeTyped("deniz")).toBe("");
    (await nth(0)).answer(stored("one"));
    await settled([]);
    keepTyped("deniz", "half a sentence");
    expect(takeTyped("ece")).toBe("");
    expect(takeTyped("deniz")).toBe("half a sentence");
    expect(takeTyped("deniz")).toBe("");
    keepTyped("deniz", "private");
    claimOutbox("someone-else");
    expect(takeTyped("deniz")).toBe("");
  });

  it("drops everything for another account, and never sends what was waiting", async () => {
    const { asked, deliver, nth } = server();
    sendMessage("deniz", "one", deliver);
    sendMessage("deniz", "two", deliver);
    await nth(0);
    claimOutbox("someone-else");
    expect(unsent()).toEqual([]);
    asked[0]!.answer(stored("one"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(asked).toHaveLength(1);
    expect(outboxOf("deniz")).toEqual({ unsent: [], sent: [] });
  });
});

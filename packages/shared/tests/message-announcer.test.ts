import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DirectMessage } from "../src/api";
import { createMessageAnnouncer, GROUP_MS } from "../src/message-announcer";

const message = (id: string, state: DirectMessage["state"] = "visible") =>
  ({ id, state, body: state === "visible" ? `Text ${id}` : null }) as DirectMessage;

describe("speaking about new messages (#424)", () => {
  let audible = true;
  const spoken: string[][] = [];
  const create = () =>
    createMessageAnnouncer({ speak: (messages) => void spoken.push(messages.map((m) => m.id)), canSpeak: () => audible });

  beforeEach(() => {
    vi.useFakeTimers();
    audible = true;
    spoken.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("speaks messages that come together once, and later ones apart", () => {
    const announcer = create();
    announcer.hear([message("a")]);
    vi.advanceTimersByTime(GROUP_MS / 2);
    announcer.hear([message("b")]);
    expect(spoken).toEqual([]);
    vi.advanceTimersByTime(GROUP_MS / 2);
    expect(spoken).toEqual([["a", "b"]]);

    announcer.hear([message("c")]);
    vi.advanceTimersByTime(GROUP_MS);
    expect(spoken).toEqual([["a", "b"], ["c"]]);
  });

  it("speaks a message once, also when a catch-up brings it again", () => {
    const announcer = create();
    announcer.hear([message("a")]);
    vi.advanceTimersByTime(GROUP_MS);
    announcer.hear([message("a"), message("b")]);
    vi.advanceTimersByTime(GROUP_MS);
    expect(spoken).toEqual([["a"], ["b"]]);
  });

  it("keeps messages that come in the background until flush", () => {
    const announcer = create();
    audible = false;
    announcer.hear([message("a")]);
    vi.advanceTimersByTime(GROUP_MS);
    announcer.hear([message("b")]);
    vi.advanceTimersByTime(GROUP_MS);
    expect(spoken).toEqual([]);
    audible = true;
    announcer.flush();
    announcer.flush();
    expect(spoken).toEqual([["a", "b"]]);
  });

  it("never speaks a message that is gone", () => {
    const announcer = create();
    announcer.hear([message("a"), message("b"), message("c", "deleted")]);
    announcer.drop("a");
    announcer.hear([message("b", "removed")]);
    vi.advanceTimersByTime(GROUP_MS);
    expect(spoken).toEqual([]);
  });

  it("says nothing after the chat is left", () => {
    const announcer = create();
    announcer.hear([message("a")]);
    announcer.stop();
    vi.advanceTimersByTime(GROUP_MS);
    expect(spoken).toEqual([]);
  });
});

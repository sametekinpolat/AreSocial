import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftSent, dropDraft, keepDraft, keepDraftsOnlyOf, keptDraft, leaveWithoutWarning, onDraftSent } from "@/lib/unsent-drafts";
import { savedBody } from "@/lib/post-draft";

/** What someone wrote but hasn't sent (#368). */
const HOME = "post:home";
let page: EventTarget;
/** Whether the browser would ask before the page unloads. */
const warns = () => {
  const event = new Event("beforeunload", { cancelable: true });
  page.dispatchEvent(event);
  return event.defaultPrevented;
};

beforeEach(() => {
  page = new EventTarget();
  vi.stubGlobal("window", page);
});
afterEach(() => {
  keepDraftsOnlyOf(null);
  vi.unstubAllGlobals();
});

describe("unsent drafts", () => {
  it("belong to one account and one place, and never to a guest", () => {
    keepDraft("ada", HOME, "Mine", "1");
    keepDraft(null, HOME, "Nobody's", "1");
    expect(keptDraft("ada", HOME)).toBe("Mine");
    expect([keptDraft("bob", HOME), keptDraft("ada", "post:community:c1"), keptDraft(null, HOME)]).toEqual([null, null, null]);
  });

  it("go when another account signs in, or nobody is signed in", () => {
    keepDraft("ada", HOME, "Mine", "1");
    keepDraftsOnlyOf("ada");
    expect(keptDraft("ada", HOME)).toBe("Mine");
    keepDraftsOnlyOf("ad");
    expect(keptDraft("ada", HOME)).toBeNull();
  });

  it("warn before the page unloads only while there is one", () => {
    expect(warns()).toBe(false);
    keepDraft("ada", HOME, "Mine", "1");
    expect(warns()).toBe(true);
    dropDraft("ada", HOME);
    expect(warns()).toBe(false);
  });

  it("don't warn while signing out, and do again when that failed", () => {
    keepDraft("ada", HOME, "Mine", "1");
    const stay = leaveWithoutWarning();
    expect(warns()).toBe(false);
    stay();
    expect(warns()).toBe(true);
  });

  it("go once sent, but not when more was written meanwhile", () => {
    const told = vi.fn();
    const stop = onDraftSent("ada", HOME, told);
    keepDraft("ada", HOME, "More", "2");
    draftSent("ada", HOME, "1");
    expect(keptDraft("ada", HOME)).toBe("More");
    draftSent("ada", HOME, "2");
    expect(keptDraft("ada", HOME)).toBeNull();
    draftSent("ada", "post:community:c1", "3");
    stop();
    draftSent("ada", HOME, "4");
    expect(told.mock.calls).toEqual([["1"], ["2"]]);
  });
});

describe("savedBody", () => {
  it("reads the same whatever the order the database gives the keys in", () => {
    const text = "Hi";
    const stored = { content: [{ content: [{ text, type: "text" }], type: "paragraph" }], type: "doc" };
    const edited = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] };
    expect(JSON.stringify(savedBody({ content: stored as never, body: null }))).toBe(JSON.stringify(savedBody({ content: edited as never, body: null })));
  });

  it("opens an older plain-text post, and one without a body", () => {
    expect(savedBody({ content: null, body: "Hi" }).bodyLength).toBe(2);
    expect(savedBody({ content: null, body: null })).toEqual({ content: null, bodyLength: 0 });
  });
});

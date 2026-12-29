import { describe, expect, it } from "vitest";
import { datedPage } from "@/lib/dated";
import { changeOf, endGuess, guessOf, newest, recordChange, startGuess, takeNewer } from "@/lib/viewer-changes";

/** Your votes and saves on older copies of a page (#379). Ids differ per test: the store lives as long as the tab. */

const vote = (up: number, mine: 1 | -1 | null = null) => ({ up, down: 0, mine });

describe("which is newer", () => {
  it("shows your change on data read before it", () => {
    expect(newest(vote(5), 100, { value: vote(6, 1), at: 200 })).toEqual(vote(6, 1));
  });
  it("shows the server's data when it was read after your change", () => {
    expect(newest(vote(5), 300, { value: vote(6, 1), at: 200 })).toEqual(vote(5));
  });
  it("counts your change when both have the same time: the vote was already stored", () => {
    expect(newest(false, 200, { value: true, at: 200 })).toBe(true);
  });
  it("shows the server's data without a change", () => {
    expect(newest(vote(5), 0, undefined)).toEqual(vote(5));
  });
});

describe("recording changes", () => {
  it("ignores an older answer that arrives late", () => {
    recordChange("ayse", "vote", "late", vote(6, 1), 200);
    recordChange("ayse", "vote", "late", vote(5), 100);
    expect(changeOf("ayse", "vote", "late")).toEqual({ value: vote(6, 1), at: 200 });
  });
  it("keeps votes and saves of one item apart", () => {
    recordChange("ayse", "vote", "both", vote(6, 1), 100);
    recordChange("ayse", "saved", "both", true, 200);
    expect(changeOf("ayse", "vote", "both")?.at).toBe(100);
    expect(changeOf("ayse", "saved", "both")?.value).toBe(true);
  });
  it("keeps an RSVP for every copy of the event until newer data (#482)", () => {
    const rsvp = (going: boolean, participantCount: number) => ({ going, participantCount });
    recordChange("ayse", "rsvp", "event", rsvp(true, 3), 200);
    // The panel loaded again after the RSVP; the post further down still has the old data.
    takeNewer("ayse", "rsvp", "event", rsvp(true, 4), 300);
    const change = changeOf("ayse", "rsvp", "event");
    expect(newest(rsvp(false, 2), 100, change)).toEqual(rsvp(true, 4));
    expect(newest(rsvp(true, 4), 300, change)).toEqual(rsvp(true, 4));
  });
  it("shows nothing to another account or a guest in the same tab", () => {
    recordChange("ayse", "vote", "private", vote(6, 1), 100);
    expect(changeOf("deniz", "vote", "private")).toBeUndefined();
    expect(changeOf(null, "vote", "private")).toBeUndefined();
  });
  it("records nothing for a guest", () => {
    recordChange(null, "saved", "guest", true, 100);
    expect(changeOf(null, "saved", "guest")).toBeUndefined();
  });
  it("takes newer data over, so older copies follow it", () => {
    recordChange("ayse", "vote", "phone", vote(6, 1), 200);
    takeNewer("ayse", "vote", "phone", vote(4, -1), 150);
    expect(changeOf("ayse", "vote", "phone")?.value).toEqual(vote(6, 1));
    takeNewer("ayse", "vote", "phone", vote(4, -1), 300);
    expect(changeOf("ayse", "vote", "phone")).toEqual({ value: vote(4, -1), at: 300 });
  });
  it("doesn't keep data for items you never changed", () => {
    takeNewer("ayse", "vote", "untouched", vote(9), 300);
    expect(changeOf("ayse", "vote", "untouched")).toBeUndefined();
  });
});

describe("dating a page", () => {
  it("uses the time before the read, so a vote stored meanwhile counts as newer", async () => {
    const before = Date.now();
    let read = 0;
    const page = await datedPage(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      read = Date.now();
      return { ok: true as const, message: "", data: { items: [{ id: "a" }], nextCursor: null } };
    });
    const asOf = page.ok ? page.data.items[0]!.asOf : 0;
    expect(asOf).toBeGreaterThanOrEqual(before);
    expect(asOf).toBeLessThan(read);
  });
});

describe("changes still on their way (#674)", () => {
  const shown = (id: string) => guessOf("ayse", "vote", id)?.shown?.value;

  it("shows until its answer, only to the account that made it", () => {
    const click = startGuess("ayse", "vote", "sending", vote(6, 1));
    expect(shown("sending")).toEqual(vote(6, 1));
    expect(guessOf("deniz", "vote", "sending")).toBeUndefined();
    expect(guessOf("ayse", "saved", "sending")).toBeUndefined();
    expect(endGuess("ayse", "vote", "sending", click)).toBe(true);
    expect(guessOf("ayse", "vote", "sending")).toBeUndefined();
  });
  it("keeps the newer click when the older one is answered first", () => {
    const [first, second] = [startGuess("ayse", "vote", "twice", vote(6, 1)), startGuess("ayse", "vote", "twice", vote(5))];
    expect(endGuess("ayse", "vote", "twice", first)).toBe(false);
    expect(shown("twice")).toEqual(vote(5));
    expect(endGuess("ayse", "vote", "twice", second)).toBe(true);
    expect(guessOf("ayse", "vote", "twice")).toBeUndefined();
  });
  it("stays on its way, without a guess, while only an older click runs", () => {
    const [first, second] = [startGuess("ayse", "vote", "late", vote(6, 1)), startGuess("ayse", "vote", "late", vote(5))];
    expect(endGuess("ayse", "vote", "late", second)).toBe(true);
    expect(guessOf("ayse", "vote", "late")).toMatchObject({ shown: null, running: 1 });
    expect(endGuess("ayse", "vote", "late", first)).toBe(false);
    expect(guessOf("ayse", "vote", "late")).toBeUndefined();
  });
  it("keeps nothing for a guest", () => {
    startGuess(null, "saved", "guest", true);
    expect(guessOf(null, "saved", "guest")).toBeUndefined();
  });
});

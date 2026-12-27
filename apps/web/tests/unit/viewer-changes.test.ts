import { describe, expect, it } from "vitest";
import { datedPage } from "@/lib/dated";
import { changeOf, newest, recordChange, takeNewer } from "@/lib/viewer-changes";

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

import { describe, expect, it } from "vitest";
import { appendPage, mergeFirstPage } from "@/hooks/use-infinite-feed";

const posts = (...ids: string[]) => ids.map((id) => ({ id }));
const ids = (list: { items: { id: string }[] }) => list.items.map((p) => p.id);

describe("appendPage (#167)", () => {
  it("adds the next batch and leaves out posts already shown", () => {
    expect(appendPage(posts("a", "b"), posts("b", "c")).map((p) => p.id)).toEqual(["a", "b", "c"]);
  });
});

describe("mergeFirstPage (#167)", () => {
  const shown = { items: posts("a", "b", "c", "d", "e", "f"), nextCursor: "after-f" };

  it("puts a new post on top and keeps the post it pushed out of the first batch", () => {
    // First batch of 3: "n" is new, so "c" no longer fits in it.
    const merged = mergeFirstPage(shown, { items: posts("n", "a", "b"), nextCursor: "after-b" });
    expect(ids(merged)).toEqual(["n", "a", "b", "c", "d", "e", "f"]);
    expect(merged.nextCursor).toBe("after-f");
  });

  it("drops a deleted post from the first batch and keeps what was loaded after it", () => {
    const merged = mergeFirstPage(shown, { items: posts("a", "c", "d"), nextCursor: "after-d" });
    expect(ids(merged)).toEqual(["a", "c", "d", "e", "f"]);
    expect(merged.nextCursor).toBe("after-f");
  });

  it("uses the fresh batch's cursor when nothing was loaded past it", () => {
    const firstOnly = { items: posts("a", "b", "c"), nextCursor: "after-c" };
    const merged = mergeFirstPage(firstOnly, { items: posts("a", "c", "d"), nextCursor: "after-d" });
    expect(ids(merged)).toEqual(["a", "c", "d"]);
    expect(merged.nextCursor).toBe("after-d");
  });

  it("takes the fresh version of a post that was edited", () => {
    const edited = { id: "a", title: "new" };
    const merged = mergeFirstPage({ items: [{ id: "a", title: "old" }], nextCursor: null }, { items: [edited], nextCursor: null });
    expect(merged.items[0]).toBe(edited);
  });

  it("starts over when no shown post is in the fresh batch", () => {
    const merged = mergeFirstPage(shown, { items: posts("x", "y", "z"), nextCursor: "after-z" });
    expect(ids(merged)).toEqual(["x", "y", "z"]);
    expect(merged.nextCursor).toBe("after-z");
  });
});

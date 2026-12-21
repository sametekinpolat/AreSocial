import { describe, expect, it } from "vitest";
import { linkify } from "../src/linkify";

describe("linkify", () => {
  it("leaves plain text alone", () => {
    expect(linkify("Hello there")).toEqual([{ kind: "text", text: "Hello there" }]);
  });

  it("finds http(s) and www links, without trailing punctuation", () => {
    expect(linkify("See https://arel.edu.tr/x?a=1, or www.example.com.")).toEqual([
      { kind: "text", text: "See " },
      { kind: "link", text: "https://arel.edu.tr/x?a=1", href: "https://arel.edu.tr/x?a=1" },
      { kind: "text", text: ", or " },
      { kind: "link", text: "www.example.com", href: "https://www.example.com" },
      { kind: "text", text: "." },
    ]);
  });

  it("keeps a closing bracket that belongs to the link", () => {
    expect(linkify("(https://en.wikipedia.org/wiki/Foo_(bar))")[1]).toEqual({
      kind: "link",
      text: "https://en.wikipedia.org/wiki/Foo_(bar)",
      href: "https://en.wikipedia.org/wiki/Foo_(bar)",
    });
  });

  it("ignores other schemes", () => {
    expect(linkify("javascript:alert(1) ftp://x")).toEqual([{ kind: "text", text: "javascript:alert(1) ftp://x" }]);
  });

  it("writes the scheme itself", () => {
    expect(linkify("HTTPS://Example.com/A")[0]).toEqual({ kind: "link", text: "HTTPS://Example.com/A", href: "https://Example.com/A" });
    expect(linkify("http://example.com")[0]).toMatchObject({ href: "http://example.com" });
  });

  it("stays fast on long runs of punctuation", () => {
    const text = `https://a.co/${"!".repeat(50_000)}x ${"https://b.co".concat("!".repeat(50_000))}`;
    const started = performance.now();
    const parts = linkify(text);
    expect(performance.now() - started).toBeLessThan(200);
    expect(parts.at(-1)).toEqual({ kind: "text", text: "!".repeat(50_000) });
  });
});

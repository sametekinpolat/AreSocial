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
});

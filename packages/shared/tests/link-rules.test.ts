import { describe, expect, it } from "vitest";
import { LIVE_LINK, isLinkable } from "../src/link-rules";

describe("isLinkable (#496)", () => {
  it.each(["https://a.xyz", "www.example.ai", "arel.edu.tr", "github.com", "GitHub.COM", "example.ai/docs", "arel.edu.tr:8080"])(
    "links %s",
    (address) => expect(isLinkable(address)).toBe(true)
  );

  it.each(["main.py", "README.md", "proje.zip", "iyi.de", "example.ai", "localhost:3000", "localhost/x", "192.168.1.1/x"])(
    "doesn't link %s",
    (address) => expect(isLinkable(address)).toBe(false)
  );
});

describe("LIVE_LINK (#496)", () => {
  it.each(["https://arel.edu.tr", "http://a.co/x?y=1", "www.arel.edu.tr/duyurular"])("links %s while typing", (word) =>
    expect(LIVE_LINK.test(word)).toBe(true)
  );

  it.each(["https://arel.edu.tr'ye", "https://arel.edu.tr/x’de", "https://arel.edu.tr.", "arel.edu.tr", "main.py", "https://"])(
    "leaves %s for the save",
    (word) => expect(LIVE_LINK.test(word)).toBe(false)
  );

  it("stays fast on long words", () => {
    const started = performance.now();
    expect(LIVE_LINK.test(`https://${"a.".repeat(50_000)}'`)).toBe(false);
    expect(performance.now() - started).toBeLessThan(200);
  });
});

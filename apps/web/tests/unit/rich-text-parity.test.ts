import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RichTextContent } from "@/components/rich-text/rich-text-content";
import { EDITOR_SAMPLE_DOC } from "@aresocial/shared/rich-text/editor";

/**
 * The parity document (#180) as the web shows it: the same pieces the app's
 * renderer test checks, so a post reads the same on both.
 */
describe("parity document on the web", () => {
  const html = renderToStaticMarkup(createElement(RichTextContent, { doc: EDITOR_SAMPLE_DOC }));
  const has = (pattern: RegExp) => expect(html).toMatch(pattern);

  it("shows every mark", () => {
    has(/<strong[^>]*>Thursday<\/strong>/);
    has(/<em[^>]*><strong[^>]*>5 pm<\/strong><\/em>|<strong[^>]*><em[^>]*>5 pm<\/em><\/strong>/);
    has(/<s[^>]*>B2<\/s>/);
    has(/<sup[^>]*>rd<\/sup>/);
    has(/<code[^>]*>npm test<\/code>/);
    has(/<a [^>]*href="https:\/\/example\.com"[^>]*>the doc/);
    // The spoiler is hidden until tapped, as in the app.
    has(/aria-label="Spoiler[^"]*"/);
  });

  it("shows every block", () => {
    has(/<h[1-6][^>]*>Study group this week<\/h[1-6]>/);
    has(/<ul[^>]*>[\s\S]*Bring the slides[\s\S]*Read chapter 4[\s\S]*<\/ul>/);
    has(/<ol[^>]*>[\s\S]*First topic[\s\S]*Second topic[\s\S]*<\/ol>/);
    has(/<blockquote[^>]*>[\s\S]*Practice beats talent[\s\S]*<\/blockquote>/);
    has(/<pre[^>]*>[\s\S]*const a = 1;\nconst b = 2;[\s\S]*<\/pre>/);
    has(/<table[^>]*>[\s\S]*<th[^>]*>[\s\S]*Name[\s\S]*<\/th>[\s\S]*<td[^>]*>[\s\S]*Ada[\s\S]*<\/td>[\s\S]*<\/table>/);
    has(/See you there!<br\/>The organisers/);
  });
});

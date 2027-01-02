import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Bookmark } from "lucide-react";
import { describe, expect, it } from "vitest";
import { MenuItem } from "@/components/ui/menu-item";

/** The kit's menu row, rendered as markup. */

const classOf = (html: string) => html.match(/class="([^"]*)"/)?.[1];

describe("MenuItem", () => {
  it("looks the same as a link, with the icon inside it (#734)", () => {
    const button = renderToStaticMarkup(createElement(MenuItem, { icon: Bookmark }, "Saved"));
    const link = renderToStaticMarkup(
      createElement(MenuItem, { icon: Bookmark, asChild: true }, createElement("a", { href: "/saved" }, "Saved"))
    );
    expect(link).toMatch(/^<a [^>]*href="\/saved"[^>]*><svg.*<\/svg>Saved<\/a>$/);
    expect(link).not.toContain("type=");
    expect(classOf(link)).toBe(classOf(button));
    expect(classOf(link)).toContain("focus-visible:ring");
  });
});

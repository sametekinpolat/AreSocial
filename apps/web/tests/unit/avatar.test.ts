import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Avatar, type AvatarProps } from "@/components/ui/avatar";

/** The avatar's HTML before any photo has failed; failures need a browser (tests/e2e/avatars.spec.ts). */

const PHOTO = "https://cdn.example.test/avatars/maya.webp";
const show = (props: Partial<AvatarProps>) => renderToStaticMarkup(createElement(Avatar, { name: "maya", ...props }));

describe("Avatar", () => {
  it("shows the photo, without the initials or their colour", () => {
    const html = show({ src: PHOTO });
    expect(html).toContain(`<img src="${PHOTO}" alt="maya" class="size-full object-cover"/>`);
    expect(html).not.toContain("style=");
    expect(html).not.toContain(">MA<");
  });

  it.each([null, undefined, ""])("shows the initials on their colour without a photo (%s)", (src) => {
    const html = show({ src, color: "#4A47FF" });
    expect(html).not.toContain("<img");
    expect(html).toContain("background-color:#4A47FF");
    expect(html).toContain('<span aria-label="maya" role="img">MA</span>');
  });
});

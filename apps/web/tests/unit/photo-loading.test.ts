import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhotoCarousel } from "@/components/post/media/post-media";

/** Which photos a carousel loads with the page, and at what size (#366). */

const photos = [1, 2, 3].map((n) => ({
  id: `p${n}`,
  url: `https://media.test/${n}/lg.webp`,
  srcSet: `https://media.test/${n}/sm.webp 640w, https://media.test/${n}/lg.webp 2048w`,
  alt: null,
  caption: null,
  width: 2048,
  height: 1536,
}));

/** The attributes that decide what is downloaded and when, for each slide's backdrop and photo. */
function slides(loadAtOnce?: "first" | "all") {
  const html = renderToStaticMarkup(createElement(PhotoCarousel, { photos, loadAtOnce }));
  const images = [...html.matchAll(/<img [^>]*>/g)].map(([tag]) => {
    const of = (name: string) => new RegExp(` ${name}="([^"]*)"`, "i").exec(tag)?.[1];
    return { src: of("src"), srcSet: of("srcset"), sizes: of("sizes"), loading: of("loading") };
  });
  return photos.map((_, i) => ({ backdrop: images[i * 2], photo: images[i * 2 + 1] }));
}

describe("PhotoCarousel", () => {
  it.each([
    [undefined, ["lazy", "lazy", "lazy"]],
    ["first", ["eager", "lazy", "lazy"]],
    ["all", ["eager", "eager", "eager"]],
  ] as const)("with loadAtOnce %s loads its photos %j", (loadAtOnce, loading) => {
    expect(slides(loadAtOnce).map(({ photo }) => photo.loading)).toEqual(loading);
  });

  it("asks for the same file for the backdrop and the photo", () => {
    for (const [i, { backdrop, photo }] of slides("first").entries()) {
      expect(backdrop).toEqual(photo);
      expect(photo).toMatchObject({ src: photos[i].url, srcSet: photos[i].srcSet });
      expect(photo.sizes).toBeTruthy();
    }
  });
});

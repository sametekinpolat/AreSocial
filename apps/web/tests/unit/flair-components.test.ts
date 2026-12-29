import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/communities/campus" }));

const { FlairPicker } = await import("@/components/flairs/flair-picker");
const { FlairFilter } = await import("@/components/flairs/flair-filter");
const { FlairColorField } = await import("@/components/flairs/flair-color-field");

/** The web's flair picker, feed filter and colour field (#320), rendered as markup. */

const flairs = [
  { id: "f1", name: "Question", colorHex: "#47A0FF" },
  { id: "f2", name: "Event", colorHex: null },
];

/** The text of each button, with whether it's pressed. */
function buttons(html: string) {
  return [...html.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>([^<]*)<\/button>/g)].map(([, pressed, label]) => `${label}${pressed === "true" ? " ✓" : ""}`);
}

const picker = (props: Partial<Parameters<typeof FlairPicker>[0]>) =>
  renderToStaticMarkup(createElement(FlairPicker, { flairs, value: null, onChange: () => {}, ...props }));

describe("FlairPicker", () => {
  it("offers None plus every flair, the picked one pressed in its own colour", () => {
    const html = picker({ value: "f1" });
    expect(buttons(html)).toEqual(["None", "Question ✓", "Event"]);
    expect(html).toContain("background-color:#47A0FF");
    expect(html).toContain("(optional)");
  });

  it("leaves out None when a flair is required", () => {
    expect(buttons(picker({ required: true }))).toEqual(["Question", "Event"]);
    expect(picker({ required: true })).toContain('aria-label="Flair (required)"');
  });

  it("keeps a post's retired flair as a choice", () => {
    const retired = { id: "old", name: "Old", colorHex: null };
    expect(buttons(picker({ current: retired, value: "old" }))).toEqual(["None", "Old ✓", "Question", "Event"]);
  });

  it("shows nothing for a community without flairs", () => {
    expect(picker({ flairs: [] })).toBe("");
  });
});

describe("FlairFilter", () => {
  const filter = (current: string | null, sort = "new") => renderToStaticMarkup(createElement(FlairFilter, { flairs, current, sort }));
  const links = (html: string) =>
    [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(([tag, href, label]) => `${label} ${href.replace(/&amp;/g, "&")}${tag.includes('aria-current="true"') ? " ✓" : ""}`);

  it("links each flair to the feed with ?flair=, keeping the sort", () => {
    expect(links(filter(null, "top"))).toEqual([
      "All /communities/campus?sort=top ✓",
      "Question /communities/campus?sort=top&flair=f1",
      "Event /communities/campus?sort=top&flair=f2",
    ]);
  });

  it("marks the current flair, and its chip clears the filter", () => {
    expect(links(filter("f2"))).toEqual(["All /communities/campus", "Question /communities/campus?flair=f1", "Event /communities/campus ✓"]);
  });

  it("shows nothing without flairs", () => {
    expect(renderToStaticMarkup(createElement(FlairFilter, { flairs: [], current: null, sort: "new" }))).toBe("");
  });
});

describe("FlairColorField", () => {
  const field = (value: string) => renderToStaticMarkup(createElement(FlairColorField, { id: "c", value, onChange: () => {} }));

  it("checks the matching preset, or the community colour when empty", () => {
    expect(field("#47a0ff")).toMatch(/aria-checked="true"[^>]* aria-label="#47A0FF"/);
    expect(field("")).toMatch(/aria-checked="true"[^>]* aria-label="Community colour"/);
  });

  it("flags a half-typed colour", () => {
    expect(field("#47a")).toContain("Use a colour like #47A0FF.");
    expect(field("#47A0FF")).not.toContain("Use a colour like");
  });
});

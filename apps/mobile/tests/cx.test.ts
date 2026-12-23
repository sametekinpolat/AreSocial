import { cx } from "@/lib/cx";
import config from "../tailwind.config";

const names = (theme: object) => Object.keys(theme);

describe("cx (#384)", () => {
  it("joins classes and skips falsy ones", () => {
    expect(cx("flex-1", false, null, undefined, "gap-2")).toBe("flex-1 gap-2");
  });

  it.each([
    ["colour", ["text-fg", "text-danger"], "text-danger"],
    ["colour, keeping the size", ["text-sm text-fg", "text-event-fg"], "text-sm text-event-fg"],
    ["size, with its line height", ["text-[15px] leading-6", "text-xs"], "text-xs"],
    ["line height", ["text-sm leading-6", "leading-5"], "text-sm leading-5"],
    ["background", ["bg-surface-2", "bg-surface"], "bg-surface"],
    ["padding", ["p-4", "p-3"], "p-3"],
    ["one side of the padding", ["p-4", "pt-2"], "p-4 pt-2"],
    ["a corner in brackets", ["rounded-control", "rounded-[18px]"], "rounded-[18px]"],
  ])("lets the last class win: %s", (_, classes, expected) => {
    expect(cx(...classes)).toBe(expected);
  });

  // A name added to the Tailwind config must be known to `cx` too.
  it.each(names(config.theme.extend.fontFamily))("knows the font %s", (name) => {
    expect(cx("font-sans", `font-${name}`)).toBe(`font-${name}`);
  });
  it.each(names(config.theme.extend.borderRadius))("knows the corner %s", (name) => {
    expect(cx("rounded-md", `rounded-${name}`)).toBe(`rounded-${name}`);
  });
  it.each(names(config.theme.extend.spacing))("knows the step %s", (name) => {
    expect(cx("h-1 pl-1", `h-${name} pl-${name}`)).toBe(`h-${name} pl-${name}`);
  });
  it.each(names(config.theme.colors))("knows the colour %s", (name) => {
    expect(cx("text-sm text-fg", `text-${name}`)).toBe(`text-sm text-${name}`);
  });
});

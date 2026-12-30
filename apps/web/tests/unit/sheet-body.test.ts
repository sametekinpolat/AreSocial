import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every sheet scrolls in the kit's `SheetBody`, so its handle, title and X stay
 * in view (#641). If this fails, put what follows the title in a `SheetBody`.
 */

const SRC = path.resolve(__dirname, "../../src");
/** These bring their own fixed top and scrolling list. */
const OWN_LAYOUT = ["components/app-shell.tsx", "components/search/quick-search.tsx"];

const sheets = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll(path.sep, "/"))
  .filter((file) => file.endsWith(".tsx") && file !== "components/ui/sheet.tsx" && !OWN_LAYOUT.includes(file))
  .flatMap((file) =>
    [...readFileSync(path.join(SRC, file), "utf8").matchAll(/<SheetContent\b[\s\S]*?<\/SheetContent>/g)].map(([code]) => ({ file, code }))
  );

describe("sheets", () => {
  it("are found", () => {
    expect(sheets.length).toBeGreaterThan(5);
  });

  it.each(sheets)("$file scrolls in a SheetBody", ({ code }) => {
    expect(code).toContain("<SheetBody");
    expect(code.slice(0, code.indexOf(">\n"))).not.toMatch(/overflow-/);
  });
});

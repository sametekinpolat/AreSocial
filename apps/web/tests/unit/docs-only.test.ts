import { describe, expect, it } from "vitest";
import { isDocsOnly } from "../../../../scripts/docs-only.mjs";

describe("which pull requests skip the slow tests (#653)", () => {
  it("skips them when every file is a document", () => {
    expect(
      isDocsOnly([
        "README.md",
        "CONTRIBUTING.md",
        "docs/deployment.md",
        "docs/database/er diagram/AUTH & USER PROFILES.svg",
        ".github/pull_request_template.md",
        ".claude/skills/graphify/references/query.md",
        "apps/mobile/AGENTS.md",
      ]),
    ).toBe(true);
  });

  it("runs them when one file isn't a document", () => {
    expect(isDocsOnly(["docs/deployment.md", "apps/web/src/lib/utils.ts"])).toBe(false);
  });

  it.each([
    "apps/web/src/lib/notes.md",
    "apps/web/public/help.md",
    "apps/web/tests/fixtures/geoip/README.md",
    "docs/build.mjs",
    ".github/workflows/ci.yaml",
    "LICENCE",
    "README.md.ts",
    "package.json",
  ])("runs them for %s", (file) => {
    expect(isDocsOnly([file])).toBe(false);
  });

  it("runs them when no changed file was found", () => {
    expect(isDocsOnly([])).toBe(false);
  });
});

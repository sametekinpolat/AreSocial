import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

/** The lint rule that keeps server actions inside `callAction` (#370). */
const eslint = new ESLint({ cwd: fileURLToPath(new URL("../..", import.meta.url)) });

async function flagged(body: string, { filePath = "src/components/example.ts", directive = '"use client";' } = {}) {
  const [result] = await eslint.lintText(`${directive}\nexport async function example() {\n  ${body}\n}\n`, { filePath });
  expect(result!.messages.filter((m) => m.fatal)).toEqual([]);
  return result!.messages.some((m) => m.ruleId === "no-restricted-syntax" && m.severity === 2);
}

describe("unprotected server actions", () => {
  it.each([
    ["awaited", "const result = await saveAction(1);"],
    ["awaited in a choice", "await (Math.random() > 1 ? saveAction(1) : otherAction());"],
    ["chained", "saveAction(1).then(() => {});"],
    ["started in a transition", "startTransition(() => saveAction(1));"],
    ["awaited in a transition", "startSaving(async () => { await saveAction(1); });"],
  ])("refuses one that is %s", async (_, body) => {
    expect(await flagged(body)).toBe(true);
  }, 60_000);

  it.each([
    ["awaited", "const result = await callAction(() => saveAction(1));"],
    ["a choice", "await callAction(() => (Math.random() > 1 ? saveAction(1) : otherAction()));"],
    ["in a transition", "startTransition(async () => { await callAction(() => saveAction(1)); });"],
    ["passed to a function that uses it", "run(() => saveAction(1));"],
  ])("accepts callAction: %s", async (_, body) => {
    expect(await flagged(body)).toBe(false);
  }, 60_000);

  it("covers hooks and pages, but not server components", async () => {
    const body = "await saveAction(1);";
    expect(await flagged(body, { filePath: "src/hooks/example.ts" })).toBe(true);
    expect(await flagged(body, { filePath: "src/app/(main)/example.ts" })).toBe(true);
    expect(await flagged(body, { filePath: "src/app/(main)/example.ts", directive: "" })).toBe(false);
  }, 60_000);
});

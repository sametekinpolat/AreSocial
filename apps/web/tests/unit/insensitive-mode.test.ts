import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

/** The lint rule against Prisma's `mode: "insensitive"` (#417). */
const eslint = new ESLint({ cwd: fileURLToPath(new URL("../..", import.meta.url)) });

async function flagged(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  expect(result!.messages.filter((m) => m.fatal)).toEqual([]);
  return result!.messages.some((m) => m.ruleId === "no-restricted-syntax" && m.severity === 2);
}

describe("case-insensitive mode", () => {
  it.each(["src/lib/example.ts", "src/app/example.ts", "prisma/example.ts"])("is refused in %s", async (filePath) => {
    expect(await flagged('export const where = { equals: "a", mode: "insensitive" };', filePath)).toBe(true);
    expect(await flagged('export const where = { equals: "a", mode: "insensitive" as const };', filePath)).toBe(true);
    expect(await flagged("export const where = (QueryMode: { insensitive: string }) => ({ mode: QueryMode.insensitive });", filePath)).toBe(true);
  }, 60_000);

  it("leaves other modes and plain comparisons alone", async () => {
    expect(await flagged('export const options = { mode: "cors", where: { email: "a" } };', "src/lib/example.ts")).toBe(false);
  }, 60_000);
});

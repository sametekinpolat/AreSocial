import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { makeUser } from "./factories";
import { resolveTestEnv } from "./test-env";

describe("test harness", () => {
  it("runs against a test database", async () => {
    const [{ db }] = await prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
    expect(db).toMatch(/test/i);
  });

  it("starts every test with empty tables (1/2)", async () => {
    await makeUser();
    expect(await prisma.user.count()).toBe(1);
  });

  it("starts every test with empty tables (2/2)", async () => {
    expect(await prisma.user.count()).toBe(0);
  });

  it("refuses databases whose name lacks 'test'", () => {
    expect(() => resolveTestEnv({ TEST_DATABASE_URL: "postgresql://u:p@localhost:5432/mydatabase" })).toThrow(
      /must contain "test" or "e2e"/
    );
    expect(resolveTestEnv({ DATABASE_URL: "postgresql://u:p@localhost:5432/mydatabase?schema=public" }).dbName).toBe(
      "arel_test"
    );
  });
});

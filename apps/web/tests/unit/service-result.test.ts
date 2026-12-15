import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { fail, guard, invalid, isUniqueViolation, ok, toActionState } from "@/lib/services/result";

describe("ok / fail", () => {
  it("builds the result shapes", () => {
    expect(ok("Saved")).toEqual({ ok: true, message: "Saved", data: undefined });
    expect(ok("Saved", { id: 1 })).toEqual({ ok: true, message: "Saved", data: { id: 1 } });
    expect(fail("FORBIDDEN", "Nope")).toEqual({ ok: false, code: "FORBIDDEN", error: "Nope" });
  });
});

describe("invalid", () => {
  it("uses the first zod message with an optional prefix", () => {
    const { error } = z.object({ a: z.string().min(2, "Too short") }).safeParse({ a: "x" });
    expect(invalid(error!, "Bad input")).toEqual(fail("INVALID", "Too short"));
    expect(invalid(error!, "Bad input", "Title: ")).toEqual(fail("INVALID", "Title: Too short"));
  });
});

describe("guard", () => {
  it("passes results through", async () => {
    await expect(guard("save", "Could not save", async () => ok("Saved"))).resolves.toEqual(ok("Saved"));
    await expect(guard("save", "Could not save", async () => fail("NOT_FOUND", "Gone"))).resolves.toEqual(
      fail("NOT_FOUND", "Gone")
    );
  });

  it("logs unexpected errors and returns INTERNAL", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("db down");

    const result = await guard("save", "Could not save", async () => {
      throw boom;
    });

    expect(result).toEqual(fail("INTERNAL", "Could not save"));
    expect(log).toHaveBeenCalledWith("save failed", boom);
  });
});

describe("isUniqueViolation", () => {
  const prismaError = (code: string) =>
    new Prisma.PrismaClientKnownRequestError("x", { code, clientVersion: "test" });

  it("detects P2002 only", () => {
    expect(isUniqueViolation(prismaError("P2002"))).toBe(true);
    expect(isUniqueViolation(prismaError("P2025"))).toBe(false);
    expect(isUniqueViolation(new Error("P2002"))).toBe(false);
  });
});

describe("toActionState", () => {
  it("maps results onto the form state", () => {
    expect(toActionState(ok("Done"))).toEqual({ success: "Done" });
    expect(toActionState(fail("INVALID", "Bad"))).toEqual({ error: "Bad" });
  });
});

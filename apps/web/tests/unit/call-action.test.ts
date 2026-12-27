import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { APP_UPDATED_MESSAGE, MISSING_SCRIPT_MESSAGE, NETWORK_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";
import { callAction } from "@/lib/call-action";

describe("callAction (#370)", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => void vi.restoreAllMocks());

  it("returns the action's own result unchanged, also an error or nothing", async () => {
    for (const result of [{ success: "Saved" }, { error: "Too fast" }, undefined]) {
      expect(await callAction(async () => result)).toBe(result);
    }
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ["no connection", new TypeError("Failed to fetch"), NETWORK_MESSAGE],
    ["an unusable answer", new Error("An unexpected response was received from the server."), UNEXPECTED_MESSAGE],
    ["an action the server no longer has", new UnrecognizedActionError("not found"), APP_UPDATED_MESSAGE],
    ["a script file that is gone", Object.assign(new Error("gone"), { name: "ChunkLoadError" }), MISSING_SCRIPT_MESSAGE],
  ])("turns %s into an error result and logs the original", async (_, error, message) => {
    expect(await callAction(() => Promise.reject(error))).toEqual({
      ok: false,
      code: "INTERNAL",
      error: message,
      requestFailed: true,
    });
    expect(console.error).toHaveBeenCalledWith(expect.any(String), error);
  });

  it("lets a redirect through", async () => {
    await expect(callAction(async () => redirect("/login"))).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_REDIRECT"),
    });
  });
});

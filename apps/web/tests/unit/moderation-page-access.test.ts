import { describe, expect, it, vi } from "vitest";
import { globalModeratorPage } from "@/lib/moderation/page-access";

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect ${to}`);
  }),
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/auth", () => ({ auth: async () => null }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/moderation/global-moderator", () => ({ hasAuthenticatorApp: vi.fn() }));

describe("globalModeratorPage", () => {
  it("brings guests back to the page after signing in (#425)", async () => {
    await expect(globalModeratorPage("/moderation")).rejects.toThrow("redirect /login?callbackUrl=%2Fmoderation");
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/actions/moderation", () => ({}));

const { GovernanceTab } = await import("@/components/moderation/governance-tab");

const all = { canManagePosts: true, canRestrictUsers: true, canManageSettings: true };
const person = (id: string, isLeaving?: boolean) => ({ ...all, userId: id, user: { id, username: id }, isLeaving });

describe("the moderator team", () => {
  it("marks only someone whose account is being deleted (#409)", () => {
    const html = renderToStaticMarkup(
      createElement(GovernanceTab, {
        community: { id: "c1", name: "campus", status: "ACTIVE", ownerId: "ada", closedByPlatform: false, platformCloseReason: null },
        moderators: [person("ada", false), person("ben", true), person("cem")],
        ctx: { isGlobalModerator: false, isCommunityOwner: true, canGovernCommunity: true },
      })
    );
    const rows = html.split("<li").slice(1);
    expect(rows.map((row) => row.includes("Account being deleted"))).toEqual([false, true, false]);
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { COMMUNITY_CLOSURE, COMMUNITY_DELETION } from "@aresocial/shared/communities";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/actions/moderation", () => ({}));

const { GovernanceTab } = await import("@/components/moderation/governance-tab");
const { ModLogTab } = await import("@/components/moderation/mod-log-tab");

const OWNER = { isGlobalModerator: false, isCommunityOwner: true, canGovernCommunity: true };
const GLOBAL = { isGlobalModerator: true, isCommunityOwner: false, canGovernCommunity: true };
const BOTH = { ...GLOBAL, isCommunityOwner: true };

const plain = (html: string) => html.replace(/&#x27;/g, "'");
const page = (status: "ACTIVE" | "CLOSED", ctx: typeof OWNER, closedByPlatform = false) =>
  plain(
    renderToStaticMarkup(
      createElement(GovernanceTab, {
        community: { id: "c1", name: "campus", status, ownerId: "ada", closedByPlatform, platformCloseReason: closedByPlatform ? "Harassment" : null },
        moderators: [],
        ctx,
      })
    )
  );

/** The status section of the web's Team & community tab (#408). */
describe("community status", () => {
  it.each([["its owner", OWNER], ["an owner who is a global moderator", BOTH]])("shows %s the reason instead of the button", (_, ctx) => {
    const html = page("CLOSED", ctx, true);
    expect(html).toContain(COMMUNITY_CLOSURE.byPlatform);
    expect(html).toContain("Reason: Harassment");
    expect(html).toContain("Closed by AreSocial");
    expect(html).not.toContain("Reopen community");
    expect(html).not.toContain(COMMUNITY_DELETION.alternative);
  });

  it("lets the owner reopen their own closure", () => {
    const html = page("CLOSED", OWNER);
    expect(html).toContain("Reopen community");
    expect(html).not.toContain("AreSocial team closed");
    expect(html).not.toContain("Close for AreSocial");
  });

  it("asks a global moderator for a reason, and lets them reopen or take over", () => {
    const open = page("ACTIVE", GLOBAL);
    expect(open).toContain(COMMUNITY_CLOSURE.effect);
    expect(open).toContain(COMMUNITY_CLOSURE.reasonLabel);
    expect(page("ACTIVE", OWNER)).toContain("Reason for closing (optional)");

    const byOwner = page("CLOSED", GLOBAL);
    expect(byOwner).toContain("Reopen community");
    expect(byOwner).toContain("Close for AreSocial");
    const byPlatform = page("CLOSED", GLOBAL, true);
    expect(byPlatform).toContain("Reopen community");
    expect(byPlatform).not.toContain("Close for AreSocial");
  });
});

it("shows reasons in the web's mod log, and what was done for AreSocial", () => {
  const entry = { action: "CLOSE_COMMUNITY", createdAt: new Date(), moderator: { id: "g", username: "gia" }, targetUser: null, targetPost: null, targetComment: null };
  const html = renderToStaticMarkup(
    createElement(ModLogTab, {
      entries: [
        { ...entry, id: "1", details: { reason: "Harassment", byPlatform: true } },
        { ...entry, id: "2", details: { reason: "account_deletion" } },
      ],
    })
  );
  expect(html).toContain("closed the community for AreSocial");
  expect(html).toContain("“Harassment”");
  expect(html).not.toContain("account_deletion");
});

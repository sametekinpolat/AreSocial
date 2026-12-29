import { describe, expect, it } from "vitest";
import { MOD_REASON_MAX, ModReasonSchema, modLogDetails, moderationNoticeText, platformRemoval, reasonLabel, roleNoticeText, type ModerationNotice } from "../src/moderation";
import { BANNED_MESSAGE, restrictionMessage } from "../src/restrictions";
import { PUSH_NOTIFICATION_TYPES } from "../src/validations/settings";

/** What people read about a moderation decision (#537). */

const nothing: ModerationNotice = { removed: null, restriction: null, lifted: null, byTeam: false };
const say = (moderation: Partial<ModerationNotice>, rest: { communityName?: string | null; postTitle?: string | null; note?: string | null } = {}) =>
  moderationNoticeText({ communityName: "chess", postTitle: null, note: "Rule 2", ...rest, moderation: { ...nothing, ...moderation } });
const until = "2026-12-30T11:00:00.000Z";

describe("moderationNoticeText", () => {
  it.each<[string, Partial<ModerationNotice>, string]>([
    ["a post", { removed: "post" }, "A moderator removed your post from c/chess. Reason: Rule 2"],
    ["a comment", { removed: "comment" }, "A moderator removed your comment in c/chess. Reason: Rule 2"],
    ["a restored post", { restored: "post" }, "A moderator restored your post in c/chess. Reason: Rule 2"],
    ["a restored comment", { restored: "comment" }, "A moderator restored your comment in c/chess. Reason: Rule 2"],
    ["a ban", { restriction: { type: "BAN", until: null } }, "A moderator banned you from c/chess. Reason: Rule 2"],
    ["a mute", { restriction: { type: "MUTE", until } }, "A moderator muted you in c/chess until 30 Dec 2026, 14:00 (Istanbul time). Reason: Rule 2"],
    ["an open mute", { restriction: { type: "MUTE", until: null } }, "A moderator muted you in c/chess until a moderator lifts it. Reason: Rule 2"],
    [
      "a removal with a ban",
      { removed: "comment", restriction: { type: "BAN", until: null } },
      "A moderator removed your comment in c/chess and banned you from the community. Reason: Rule 2",
    ],
  ])("describes %s", (_, notice, text) => expect(say(notice)).toBe(text));

  it("names the post, the AreSocial team and a missing reason", () => {
    expect(say({ removed: "post", byTeam: true }, { postTitle: "Notes", note: null })).toBe(
      "The AreSocial team removed your post “Notes” from c/chess. No reason was given."
    );
    expect(say({ removed: "message", byTeam: true }, { communityName: null })).toBe("The AreSocial team removed a message you sent. Reason: Rule 2");
  });

  it("asks for no reason when something is lifted", () => {
    expect(say({ lifted: "BAN" }, { note: null })).toBe("A moderator lifted your ban from c/chess.");
    expect(say({ lifted: "MUTE" }, { note: null })).toBe("A moderator lifted your mute in c/chess.");
  });

  it("is null for what this build can't read", () => {
    expect(say({ removed: "event" as never })).toBeNull();
    expect(say({})).toBeNull();
    expect(moderationNoticeText({ communityName: null, postTitle: null, note: null })).toBeNull();
  });
});

describe("a closed community (#408)", () => {
  it("says who closed or reopened it", () => {
    expect(say({ community: "CLOSED", byTeam: true })).toBe("The AreSocial team closed your community c/chess. Reason: Rule 2");
    expect(say({ community: "REOPENED", byTeam: true }, { note: null })).toBe("The AreSocial team reopened your community c/chess.");
  });
});

describe("modLogDetails", () => {
  it("gives the reason ready to print, and never the server's own code", () => {
    expect(modLogDetails({ reason: "Spam" })).toEqual({ reason: "“Spam”", forPlatform: false });
    expect(modLogDetails({ reason: "Spam", byPlatform: true }).forPlatform).toBe(true);
    expect(modLogDetails({ reason: "account_deletion" }).reason).toBe("Account being deleted");
    for (const details of [null, "x", {}, { reason: null }, { reason: 5 }]) expect(modLogDetails(details)).toEqual({ reason: null, forPlatform: false });
  });
});

describe("roleNoticeText", () => {
  it.each([
    ["MODERATOR_ADDED", "You are now a moderator of c/chess."],
    ["MODERATOR_REMOVED", "You are no longer a moderator of c/chess."],
    ["OWNER", "You are now the owner of c/chess."],
    ["OWNER_LEFT", "You are now the owner of c/chess, because its previous owner left."],
  ] as const)("describes %s", (change, text) => expect(roleNoticeText({ role: { change }, communityName: "chess" })).toBe(text));

  it("is null for what this build can't read", () => {
    expect(roleNoticeText({ role: { change: "HELPER" as never }, communityName: "chess" })).toBeNull();
    expect(roleNoticeText({ communityName: "chess" })).toBeNull();
  });
});

describe("restrictionMessage", () => {
  const expiresAt = new Date("2026-12-30T11:00:00.000Z");
  it("adds the end and the reason, where there are any", () => {
    expect(restrictionMessage({ type: "BAN", expiresAt: null, reason: null })).toBe(BANNED_MESSAGE);
    expect(restrictionMessage({ type: "BAN", expiresAt: null, reason: "Threats" })).toBe(`${BANNED_MESSAGE} Reason: Threats`);
    expect(restrictionMessage({ type: "MUTE", expiresAt, reason: "Spam" })).toBe(
      "You are muted in this community and can't post or comment. This ends on 30 Dec 2026, 14:00 (Istanbul time). Reason: Spam"
    );
  });
});

describe("reasons", () => {
  it("trims, treats blank as none and limits the length", () => {
    expect(ModReasonSchema.parse("  Spam ")).toBe("Spam");
    expect(ModReasonSchema.parse("   ")).toBeUndefined();
    expect(ModReasonSchema.safeParse("x".repeat(MOD_REASON_MAX)).success).toBe(true);
    expect(ModReasonSchema.safeParse("x".repeat(MOD_REASON_MAX + 1)).success).toBe(false);
  });

  it("always says who reads it", () => {
    expect(reasonLabel(true)).toBe("Reason (shown to the user)");
    expect(reasonLabel(false, "Why?")).toBe("Why? (optional, shown to the user)");
  });
});

it("can't be muted on a phone", () => expect(PUSH_NOTIFICATION_TYPES).not.toContain("MODERATION"));

describe("platformRemoval (#464)", () => {
  const none = { post: null, comment: null, message: null };
  const no = { canRemove: false, takesOver: false };
  const gone = (removalLevel: string | null) => ({ isDeleted: true, removalLevel });

  it("says what a global moderator can still remove", () => {
    expect(platformRemoval({ ...none, post: { isDeleted: false, removalLevel: null } })).toEqual({ canRemove: true, takesOver: false });
    expect(platformRemoval({ ...none, comment: gone("COMMUNITY") })).toEqual({ canRemove: true, takesOver: true });
    // The team removed it already, its author deleted it, or the report is about a person.
    for (const report of [{ ...none, post: gone("PLATFORM") }, { ...none, comment: gone(null) }, none]) expect(platformRemoval(report)).toEqual(no);
    expect(platformRemoval({ ...none, message: { removedAt: null } })).toEqual({ canRemove: true, takesOver: false });
    expect(platformRemoval({ ...none, message: { removedAt: "2026-12-16T09:00:00Z" } })).toEqual(no);
  });
});

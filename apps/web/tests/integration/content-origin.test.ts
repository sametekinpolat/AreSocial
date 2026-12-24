import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { runWithOrigin, setFallbackOrigin, type RequestOrigin } from "@/lib/origin";
import { POST as createPostRoute } from "@/app/api/v1/posts/route";
import { POST as uploadRoute } from "@/app/api/v1/media/uploads/route";
import { createPost, setPostVote, updatePost } from "@/lib/services/posts";
import { createComment, editComment } from "@/lib/services/comments";
import { createCommunity, sendInvite } from "@/lib/services/communities";
import { createEvent, setRsvp } from "@/lib/services/events";
import { createEventAction } from "@/actions/events";
import { reportPost } from "@/lib/services/reports";
import { registerUser } from "@/lib/services/account";
import { setPostSaved } from "@/lib/services/saved";
import { collectUserData } from "@/lib/data-export/collect";
import {
  expireActivityRecords,
  exportActivityRecords,
  listLegalHolds,
  lookUpActivityRecords,
  setRecordLegalHold,
} from "@/lib/services/legal-records";
import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";
import { EVIDENCE_LIMITS } from "@aresocial/shared/validations/evidence";
import { expectFail, expectOk, hoursFromNow, join, makeComment, makeCommunity, makeGlobalModerator, makeModerator, makePost, makeUser, AGREED } from "./factories";
import { json, makeAppUser, postJson, tokenFor } from "./api-helpers";
import { TEST_ORIGIN } from "./setup";

/**
 * Where content came from (#267): one ContentOrigin row per recorded action,
 * written in the action's own transaction; the global moderators' lookup,
 * export and legal hold; expiry.
 */

vi.mock("@/lib/media/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/storage")>()),
  presignUpload: vi.fn(async (key: string, contentType: string) => ({
    url: `https://s3.test/uploads/${key}?signed`,
    headers: { "Content-Type": contentType },
    expiresIn: 300,
  })),
}));
vi.mock("@/lib/media/queue", () => ({
  enqueueProcessMedia: vi.fn(async () => {}),
  enqueueLinkPreview: vi.fn(async () => {}),
  enqueueRelocateMedia: vi.fn(async () => {}),
  enqueueEventNotifications: vi.fn(async () => {}),
}));
// The browser behind a server action (#412).
const browser = vi.hoisted(() => ({ userId: null as string | null, sessionId: "", headers: {} as Record<string, string> }));
vi.mock("@/auth", () => ({
  auth: async () => (browser.userId ? { user: { id: browser.userId, sessionId: browser.sessionId } } : null),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(browser.headers) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/media/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/config")>()),
  isMediaConfigured: () => true,
}));

const WEB: RequestOrigin = {
  client: "WEB",
  webSessionId: "6f1c2b9e-1d2a-4c3b-9e8f-0a1b2c3d4e5f",
  mobileSessionId: null,
  ip: "203.0.113.7",
  port: 51234,
  userAgent: "Mozilla/5.0 test",
};
const web = <T>(work: () => Promise<T>) => runWithOrigin(WEB, work);
const rows = () => prisma.contentOrigin.findMany({ orderBy: { createdAt: "asc" } });
const PASSWORD = "Strong-Password-For-Tests-9";

/** An exported file's `#` lines, column names and rows. */
function readCsv(csv: string) {
  const lines = csv.trimEnd().split("\r\n");
  const start = lines.findIndex((l) => !l.startsWith("#"));
  return {
    header: lines.slice(0, start),
    columns: lines[start],
    rows: lines.slice(start + 1).map((l) => l.slice(1, -1).split('","')),
  };
}

const eventIn = (community: { id: string; name: string }) => ({
  communityId: community.id,
  communityName: community.name,
  title: "Study night",
  description: "Bring snacks",
  startTime: hoursFromNow(24),
  endTime: hoursFromNow(26),
});

afterEach(() => {
  setFallbackOrigin({ ...TEST_ORIGIN });
  browser.userId = null;
});

describe("recording", () => {
  it("writes one row per action, with the request's address, port, session and app", async () => {
    const author = await makeUser();
    const invitee = await makeUser();
    const { name } = expectOk(await web(() => createCommunity(author.id, { name: "origin_club", description: "d", isNsfw: false })));
    const club = await prisma.community.findUniqueOrThrow({ where: { name } });
    const { postId } = expectOk(await web(() => createPost(author.id, { title: "Hello", body: "Body", communityId: club.id })));
    expectOk(await web(() => updatePost(author.id, postId, { title: "Hello again", body: "Body" })));
    const { commentId } = expectOk(await web(() => createComment(author.id, { postId, body: "First" })));
    expectOk(await web(() => editComment(author.id, commentId, { body: "First, edited" })));
    expectOk(
      await web(() => sendInvite(author.id, { communityId: club.id, communityName: club.name, inviteeUsername: invitee.username! }))
    );
    const other = await makeUser();
    await join(other, club);
    expectOk(await web(() => reportPost(other.id, postId, { category: "SPAM" })));
    const signUp = await web(() =>
      registerUser({ email: "new@example.test", username: "newcomer", password: PASSWORD, confirmPassword: PASSWORD, ...AGREED }, "203.0.113.207")
    );
    expect(signUp.ok).toBe(true);

    const invite = await prisma.communityInvite.findFirstOrThrow();
    const report = await prisma.report.findFirstOrThrow();
    const newcomer = await prisma.user.findUniqueOrThrow({ where: { username: "newcomer" } });
    const recorded = await rows();
    expect(recorded.map((r) => [r.action, r.targetId, r.userId])).toEqual([
      ["COMMUNITY_CREATE", club.id, author.id],
      ["POST_CREATE", postId, author.id],
      ["POST_EDIT", postId, author.id],
      ["COMMENT_CREATE", commentId, author.id],
      ["COMMENT_EDIT", commentId, author.id],
      ["INVITE_SEND", invite.id, author.id],
      ["REPORT_CREATE", report.id, other.id],
      ["SIGN_UP", newcomer.id, newcomer.id],
    ]);
    for (const row of recorded) expect(row).toMatchObject(WEB);
  });

  it("records the app's session and source port through the API", async () => {
    const author = await makeAppUser();
    const club = await makeCommunity(author);
    const token = await tokenFor(author);
    const session = await prisma.mobileSession.findFirstOrThrow({ where: { userId: author.id } });
    const call = (path: string, body: unknown) => {
      const req = postJson(path, body, { token, ip: "198.51.100.4" });
      req.headers.set("x-client-port", "40001");
      req.headers.set("user-agent", "AreSocial/1.0 (iOS)");
      return req;
    };

    const { id: postId } = await json<{ id: string }>(
      await createPostRoute(call("/api/v1/posts", { title: "From the app", body: "Body", communityId: club.id })),
      201
    );
    const ticket = await json<{ id: string }>(
      await uploadRoute(call("/api/v1/media/uploads", { purpose: "POST_IMAGE", mimeType: "image/png", size: 1234 })),
      201
    );

    const recorded = await prisma.contentOrigin.findMany({ where: { action: { in: ["POST_CREATE", "MEDIA_UPLOAD"] } } });
    expect(recorded.map((r) => r.targetId).sort()).toEqual([postId, ticket.id].sort());
    for (const row of recorded) {
      expect(row).toMatchObject({
        client: "MOBILE",
        mobileSessionId: session.id,
        webSessionId: null,
        ip: "198.51.100.4",
        port: 40001,
        userAgent: "AreSocial/1.0 (iOS)",
      });
    }
  });

  it("fails the action when no origin is set: nothing is published without one", async () => {
    const author = await makeUser();
    const club = await makeCommunity(author);
    setFallbackOrigin(null);

    const result = await createPost(author.id, { title: "No origin", body: "Body", communityId: club.id });
    expect(result.ok).toBe(false);
    expect(await prisma.post.count()).toBe(0);
  });

  it("fails the action when the row can't be written", async () => {
    const author = await makeUser();
    const club = await makeCommunity(author);
    const post = await makePost(author, club);
    // A session id that isn't a UUID makes the insert fail.
    const broken = { ...WEB, webSessionId: "not-a-uuid" };

    const result = await runWithOrigin(broken, () => createComment(author.id, { postId: post.id, body: "Lost" }));
    expect(result.ok).toBe(false);
    expect(await prisma.comment.count()).toBe(0);
  });

  describe("event announcements (#412)", () => {
    it("records one created on the web, with the browser's address, port and session", async () => {
      const owner = await makeUser();
      const club = await makeCommunity(owner);
      setFallbackOrigin(null); // as in the running app: only withWebOrigin sets one
      Object.assign(browser, {
        userId: owner.id,
        sessionId: WEB.webSessionId,
        headers: { "x-forwarded-for": WEB.ip, "x-client-port": String(WEB.port), "user-agent": WEB.userAgent },
      });
      const form = new FormData();
      for (const [key, value] of Object.entries(eventIn(club))) form.set(key, value);

      const result = await createEventAction(form);
      expect(result.error).toBeUndefined();
      const event = await prisma.event.findUniqueOrThrow({ where: { id: result.eventId } });
      const recorded = await prisma.contentOrigin.findMany({ where: { targetId: event.postId! } });
      expect(recorded).toHaveLength(1);
      expect(recorded[0]).toMatchObject({ ...WEB, action: "POST_CREATE", userId: owner.id });
    });

    it("publishes no post and no event when the origin is missing or can't be written", async () => {
      const owner = await makeUser();
      const club = await makeCommunity(owner);
      const nothingPublished = async () => {
        expect(await prisma.post.count()).toBe(0);
        expect(await prisma.event.count()).toBe(0);
      };

      expectFail(await runWithOrigin({ ...WEB, webSessionId: "not-a-uuid" }, () => createEvent(owner.id, eventIn(club))), "INTERNAL");
      await nothingPublished();
      setFallbackOrigin(null);
      expectFail(await createEvent(owner.id, eventIn(club)), "INTERNAL");
      await nothingPublished();
    });

    it("shows up in the lookup by post link and in the creator's data download", async () => {
      const admin = await makeUser();
      await makeGlobalModerator(admin);
      const owner = await makeUser();
      const club = await makeCommunity(owner);
      const { postId } = expectOk(await web(() => createEvent(owner.id, eventIn(club))));

      const link = `https://aresocial.test/c/${club.name}/comments/${postId}/event-study-night`;
      const found = expectOk(await lookUpActivityRecords(admin.id, { q: link, reason: "Court order 2026/123" }));
      expect(found.records).toHaveLength(1);
      expect(found.records[0]).toMatchObject({ action: "POST_CREATE", targetId: postId, username: owner.username, ip: WEB.ip });

      const data = await collectUserData(owner.id);
      expect(data!.files["activity-records.json"]).toContainEqual(expect.objectContaining({ action: "POST_CREATE", id: postId, ip: WEB.ip }));
    });

    it("doesn't record RSVPs", async () => {
      const owner = await makeUser();
      const guest = await makeUser();
      const club = await makeCommunity(owner);
      await join(guest, club);
      const { eventId } = expectOk(await web(() => createEvent(owner.id, eventIn(club))));
      const before = await prisma.contentOrigin.count();

      expectOk(await web(() => setRsvp(guest.id, eventId, true)));
      expectOk(await web(() => setRsvp(guest.id, eventId, false)));
      expect(await prisma.contentOrigin.count()).toBe(before);
    });
  });

  it("doesn't record votes or saves", async () => {
    const author = await makeUser();
    const reader = await makeUser();
    const club = await makeCommunity(author);
    await join(reader, club);
    const post = await makePost(author, club);
    const before = await prisma.contentOrigin.count();

    expectOk(await web(() => setPostVote(reader.id, post.id, 1)));
    expectOk(await web(() => setPostSaved(reader.id, post.id, true)));
    expect(await prisma.contentOrigin.count()).toBe(before);
  });

  it("keeps rows when the account and content are deleted, and never lets them be changed", async () => {
    const owner = await makeUser();
    const club = await makeCommunity(owner);
    const author = await makeUser();
    await join(author, club);
    const post = await makePost(author, club);
    await prisma.user.delete({ where: { id: author.id } });
    expect(await prisma.post.count({ where: { id: post.id } })).toBe(0);

    const kept = await prisma.contentOrigin.findFirstOrThrow({ where: { targetId: post.id } });
    expect(kept.userId).toBe(author.id);
    await expect(prisma.contentOrigin.update({ where: { id: kept.id }, data: { ip: "10.0.0.1" } })).rejects.toThrow();
  });
});

describe("lookup and export", () => {
  async function scene() {
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    // The author owns no community, so the account can be deleted.
    const owner = await makeUser();
    const club = await makeCommunity(owner);
    const author = await makeUser({ email: "author@example.test" });
    await join(author, club);
    const post = await makePost(author, club);
    const comment = await makeComment(author, post);
    return { admin, author, club, post, comment };
  }
  const REASON = "Court order 2026/123";

  it("finds an account's records by username, email or a post link, and logs each lookup with its reason", async () => {
    const { admin, author, club, post } = await scene();

    const byName = expectOk(await lookUpActivityRecords(admin.id, { q: `u/${author.username}`, reason: REASON }));
    expect(byName.userId).toBe(author.id);
    expect(byName.records.map((r) => r.action).sort()).toEqual(["COMMENT_CREATE", "POST_CREATE"]);
    expect(byName.records[0]).toMatchObject({ username: author.username, ip: TEST_ORIGIN.ip, accountDeleted: false, held: false });
    expect(byName.retentionDays).toBe(730);

    const byEmail = expectOk(await lookUpActivityRecords(admin.id, { q: "author@example.test", reason: REASON }));
    expect(byEmail.records).toHaveLength(2);
    const byPost = expectOk(await lookUpActivityRecords(admin.id, { q: `https://aresocial.test/c/${club.name}/comments/${post.id}/hello`, reason: REASON }));
    expect(byPost.records.map((r) => r.targetId)).toEqual([post.id]);

    const log = await prisma.evidenceAccessLog.findMany({ where: { actorId: admin.id }, orderBy: { createdAt: "asc" } });
    expect(log.map((l) => l.action)).toEqual(["RECORD_LOOKUP", "RECORD_LOOKUP", "RECORD_LOOKUP"]);
    expect(log[0]).toMatchObject({ targetUserId: author.id });
    expect(log[0].details).toMatchObject({ reason: REASON, found: 2, recordIds: byName.records.map((r) => r.id) });
  });

  it("still finds a deleted account's records", async () => {
    const { admin, author } = await scene();
    await prisma.deletedAccount.create({ data: { id: author.id, username: author.username!, email: author.email } });
    await prisma.user.delete({ where: { id: author.id } });

    const found = expectOk(await lookUpActivityRecords(admin.id, { q: `u/${author.username}`, reason: REASON }));
    expect(found.records).toHaveLength(2);
    expect(found.records[0]).toMatchObject({ username: author.username, accountDeleted: true });
  });

  it("needs a reason, and is hidden from community moderators and users", async () => {
    const { admin, author, club } = await scene();
    const communityMod = await makeUser();
    await makeModerator(communityMod, club, { canManagePosts: true, canRestrictUsers: true, canManageSettings: true });

    expectFail(await lookUpActivityRecords(admin.id, { q: `u/${author.username}`, reason: "" }), "INVALID");
    for (const outsider of [communityMod, author]) {
      expectFail(await lookUpActivityRecords(outsider.id, { q: `u/${author.username}`, reason: REASON }), "NOT_FOUND");
      expectFail(await exportActivityRecords(outsider.id, { q: `u/${author.username}`, reason: REASON }), "NOT_FOUND");
      expectFail(await setRecordLegalHold(outsider.id, { kind: "USER", targetId: author.id, hold: true, reason: REASON }), "NOT_FOUND");
      expectFail(await listLegalHolds(outsider.id), "NOT_FOUND");
    }
    expect(await prisma.evidenceAccessLog.count({ where: { actorId: { in: [admin.id, communityMod.id, author.id] } } })).toBe(0);
  });

  it("exports a CSV that spreadsheets can't run, and logs it as an export", async () => {
    const { admin, author } = await scene();
    await prisma.contentOrigin.create({
      data: { action: "POST_CREATE", targetId: crypto.randomUUID(), userId: author.id, client: "WEB", ip: "203.0.113.9", userAgent: '=HYPERLINK("x")' },
    });

    const { csv, filename } = expectOk(await exportActivityRecords(admin.id, { q: `u/${author.username}`, reason: REASON }));
    expect(filename).toMatch(/^activity-records-\d{4}-\d{2}-\d{2}\.csv$/);
    const { header, columns, rows } = readCsv(csv);
    expect(header).toContain(`# Reason: ${REASON}`);
    expect(columns).toBe(
      "time_utc,action,target_id,user_id,username,client,session_id,ip,port,user_agent,last_used_utc,last_ip,ended_utc,end_reason"
    );
    expect(rows).toHaveLength(3);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    const log = await prisma.evidenceAccessLog.findFirstOrThrow({ where: { actorId: admin.id } });
    expect(log.action).toBe("RECORD_EXPORT");
  });
});

describe("complete exports and periods (#414)", () => {
  const REASON = "Court order 2026/414";
  const MOMENT = new Date("2026-03-10T09:00:00.000Z");

  /** A global moderator and an account with no records or sign-ins yet. */
  async function scene() {
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    return { admin, author: await makeUser() };
  }
  const record = (userId: string, createdAt: Date) =>
    prisma.contentOrigin.create({ data: { action: "MESSAGE_SEND", targetId: crypto.randomUUID(), userId, client: "WEB", createdAt } });
  const signIn = (userId: string, data: { createdAt: string; lastUsedAt: string; revokedAt?: string }) =>
    prisma.webSession.create({ data: { userId, signInIp: "203.0.113.50", lastIp: "203.0.113.51", userAgent: "Firefox", ...data } });
  /** `count` records, three to each moment, so that batches end between records of the same time. */
  const many = (userId: string, count: number) =>
    prisma.contentOrigin.createMany({
      data: Array.from({ length: count }, (_, i) => ({
        action: "MESSAGE_SEND" as const,
        targetId: crypto.randomUUID(),
        userId,
        client: "WEB" as const,
        createdAt: new Date(MOMENT.getTime() + Math.floor(i / 3) * 1000),
      })),
    });
  const lastLog = (actorId: string) =>
    prisma.evidenceAccessLog.findFirstOrThrow({ where: { actorId }, orderBy: { createdAt: "desc" } });

  it("exports every record once when there are more than the screen shows", async () => {
    const { admin, author } = await scene();
    const total = EVIDENCE_LIMITS.recordsShown + 7;
    await many(author.id, total);
    const q = `u/${author.username}`;

    const shown = expectOk(await lookUpActivityRecords(admin.id, { q, reason: REASON }));
    expect(shown.records).toHaveLength(EVIDENCE_LIMITS.recordsShown);
    expect(shown.total).toBe(total);
    expect((await lastLog(admin.id)).details).toMatchObject({ total, found: EVIDENCE_LIMITS.recordsShown, from: null, to: null });

    const { csv } = expectOk(await exportActivityRecords(admin.id, { q, reason: REASON }, { batch: 50 }));
    const { header, rows } = readCsv(csv);
    const expected = await prisma.contentOrigin.findMany({ where: { userId: author.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    expect(rows.map((r) => r[2])).toEqual(expected.map((r) => r.targetId));
    expect(header).toEqual(
      expect.arrayContaining([
        `# AreSocial activity records for "${q}"`,
        `# Accounts: u/${author.username} (${author.id})`,
        "# Period: all dates",
        `# Activity records: ${total}`,
        "# Sign-ins: 0",
        "# Records older than 730 days are deleted unless they are on legal hold.",
      ])
    );

    const log = await lastLog(admin.id);
    expect(log).toMatchObject({ action: "RECORD_EXPORT", targetUserId: author.id, sha256: createHash("sha256").update(csv).digest("hex") });
    expect(log.details).toEqual({ query: q, reason: REASON, from: null, to: null, total, found: total, sessions: 0 });
  });

  it("refuses an export above the limit, makes no file and logs none", async () => {
    const { admin, author } = await scene();
    await many(author.id, 6);
    const input = { q: `u/${author.username}`, reason: REASON };

    const refused = await exportActivityRecords(admin.id, input, { limit: 5 });
    expectFail(refused, "INVALID");
    expect(refused).toMatchObject({ error: "6 records match, and one export holds at most 5. Choose a shorter period and export it in parts." });
    expect(await prisma.evidenceAccessLog.count({ where: { actorId: admin.id } })).toBe(0);
    expect(readCsv(expectOk(await exportActivityRecords(admin.id, input, { limit: 6, batch: 3 })).csv).rows).toHaveLength(6);
  });

  it("suggests a shorter period when an export runs out of time (#388)", async () => {
    const { admin, author } = await scene();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const slow = vi.spyOn(prisma, "$transaction").mockRejectedValue(Object.assign(new Error("Transaction already closed"), { code: "P2028" }));
    const refused = await exportActivityRecords(admin.id, { q: `u/${author.username}`, reason: REASON });
    slow.mockRestore();
    expect(refused).toMatchObject({
      code: "UNAVAILABLE",
      error: `${UNAVAILABLE_MESSAGE} If this happens again, choose a shorter period.`,
    });
  });

  it("hands out nothing when the log entry can't be written", async () => {
    const { admin, author } = await scene();
    await many(author.id, 2);
    vi.spyOn(console, "error").mockImplementation(() => {});
    await prisma.$executeRaw`ALTER TABLE "EvidenceAccessLog" ADD CONSTRAINT "no_log_414" CHECK (false) NOT VALID`;
    try {
      const input = { q: `u/${author.username}`, reason: REASON };
      expectFail(await lookUpActivityRecords(admin.id, input), "INTERNAL");
      expectFail(await exportActivityRecords(admin.id, input), "INTERNAL");
    } finally {
      await prisma.$executeRaw`ALTER TABLE "EvidenceAccessLog" DROP CONSTRAINT "no_log_414"`;
      vi.restoreAllMocks();
    }
  });

  it("counts both days of a period in full, in Istanbul time", async () => {
    const { admin, author } = await scene();
    // Istanbul is three hours ahead of UTC.
    await record(author.id, new Date("2026-02-28T20:59:59.999Z"));
    const first = await record(author.id, new Date("2026-02-28T21:00:00.000Z"));
    const last = await record(author.id, new Date("2026-03-31T20:59:59.999Z"));
    const after = await record(author.id, new Date("2026-03-31T21:00:00.000Z"));
    const input = { q: `u/${author.username}`, reason: REASON };
    const ids = async (period: { from?: string; to?: string }) =>
      expectOk(await lookUpActivityRecords(admin.id, { ...input, ...period })).records.map((r) => r.id);

    expect(await ids({ from: "2026-03-01", to: "2026-03-31" })).toEqual([last.id, first.id]);
    expect((await lastLog(admin.id)).details).toMatchObject({ from: "2026-03-01", to: "2026-03-31", total: 2 });
    expect(await ids({ from: "2026-04-01" })).toEqual([after.id]);
    expect(await ids({ to: "2026-03-31" })).toHaveLength(3);
    expect(await ids({ from: "2026-03-05", to: "2026-03-05" })).toEqual([]);

    const { header, rows } = readCsv(expectOk(await exportActivityRecords(admin.id, { ...input, from: "2026-03-01", to: "2026-03-31" })).csv);
    expect(header).toContain("# Period: 2026-03-01 to 2026-03-31 (whole days, Istanbul time)");
    expect(rows.map((r) => r[2])).toEqual([last.targetId, first.targetId]);

    for (const wrong of [{ from: "2026-04-01", to: "2026-03-31" }, { from: "2026-02-30" }]) {
      expectFail(await lookUpActivityRecords(admin.id, { ...input, ...wrong }), "INVALID");
      expectFail(await exportActivityRecords(admin.id, { ...input, ...wrong }), "INVALID");
    }
  });

  it("includes the sign-ins that overlap a period, with how they ended", async () => {
    const { admin, author } = await scene();
    const march = { from: "2026-03-01", to: "2026-03-31" };
    const through = await signIn(author.id, { createdAt: "2026-01-05T10:00:00Z", lastUsedAt: "2026-04-20T10:00:00Z", revokedAt: "2026-04-21T10:00:00Z" });
    const endedIn = await signIn(author.id, { createdAt: "2026-02-01T10:00:00Z", lastUsedAt: "2026-02-20T10:00:00Z", revokedAt: "2026-03-02T10:00:00Z" });
    // Last written two minutes before the period; it may have been used since.
    const justBefore = await signIn(author.id, { createdAt: "2026-02-02T10:00:00Z", lastUsedAt: "2026-02-28T20:58:00Z" });
    await signIn(author.id, { createdAt: "2026-02-03T10:00:00Z", lastUsedAt: "2026-02-28T20:50:00Z" });
    await signIn(author.id, { createdAt: "2026-02-04T10:00:00Z", lastUsedAt: "2026-02-28T20:58:00Z", revokedAt: "2026-02-28T20:59:00Z" });
    await signIn(author.id, { createdAt: "2026-03-31T21:00:00Z", lastUsedAt: "2026-04-02T10:00:00Z" });
    const app = await prisma.mobileSession.create({
      data: {
        userId: author.id, refreshTokenHash: "h", sessionVersion: 0, deviceName: "Pixel 8", platform: "ANDROID",
        createdAt: new Date("2026-02-05T10:00:00Z"), lastUsedAt: new Date("2026-02-28T20:46:00Z"),
      },
    });

    const input = { q: `u/${author.username}`, reason: REASON, ...march };
    const wanted = [app.id, justBefore.id, endedIn.id, through.id];
    expect(expectOk(await lookUpActivityRecords(admin.id, input)).sessions.map((s) => s.id)).toEqual(wanted);

    // The account has no activity records, and its sign-ins still carry its name.
    const { header, rows } = readCsv(expectOk(await exportActivityRecords(admin.id, input)).csv);
    expect(header).toEqual(expect.arrayContaining(["# Activity records: 0", "# Sign-ins: 4"]));
    expect(rows.map((r) => r[2])).toEqual(wanted);
    expect(rows.map((r) => r[4])).toEqual(wanted.map(() => author.username));
    await prisma.webSession.update({ where: { id: endedIn.id }, data: { revokedReason: "LOGOUT" } });
    const again = readCsv(expectOk(await exportActivityRecords(admin.id, input)).csv).rows;
    expect(again.find((r) => r[2] === endedIn.id)!.slice(10)).toEqual([
      "2026-02-20T10:00:00.000Z", "203.0.113.51", "2026-03-02T10:00:00.000Z", "LOGOUT",
    ]);
  });

  it("includes sign-ins for an account id and for every matched account, and says when there are none to include", async () => {
    const { admin, author } = await scene();
    const other = await makeUser({ email: "shared@example.test" });
    await prisma.deletedAccount.create({ data: { id: author.id, username: "before_414", email: "shared@example.test" } });
    const dates = { createdAt: "2026-03-01T10:00:00Z", lastUsedAt: "2026-03-02T10:00:00Z" };
    const mine = await signIn(author.id, dates);
    const theirs = await signIn(other.id, { ...dates, createdAt: "2026-03-01T11:00:00Z" });
    const look = async (q: string) => expectOk(await lookUpActivityRecords(admin.id, { q, reason: REASON }));
    const file = async (q: string) => readCsv(expectOk(await exportActivityRecords(admin.id, { q, reason: REASON })).csv);

    const byId = await look(author.id);
    expect(byId.userId).toBe(author.id);
    expect(byId.sessions.map((s) => s.id)).toEqual([mine.id]);
    expect((await file(author.id)).rows.map((r) => r[2])).toEqual([mine.id]);

    const both = await look("shared@example.test");
    expect(both).toMatchObject({ userId: null, matchedAccounts: 2 });
    expect(both.sessions.map((s) => [s.id, s.username])).toEqual([[theirs.id, other.username], [mine.id, author.username]]);
    const shared = await file("shared@example.test");
    expect(shared.rows.map((r) => r[3])).toEqual([other.id, author.id]);
    const accounts = shared.header.find((l) => l.startsWith("# Accounts: "))!;
    expect(accounts).toContain(author.id);
    expect(accounts).toContain(other.id);

    const item = await file(crypto.randomUUID());
    expect(item.header).toEqual(
      expect.arrayContaining(["# Accounts: not an account search", "# Sign-ins: not included, because the search was not for an account"])
    );
    expect((await file("u/nobody_414")).header).toContain("# Accounts: none matched this search");
  });
});

describe("legal hold and expiry", () => {
  const OLD = new Date(Date.now() - 800 * 86_400_000);
  const old = (userId: string, targetId: string) =>
    prisma.contentOrigin.create({ data: { action: "POST_CREATE", targetId, userId, client: "WEB", createdAt: OLD } });

  it("deletes records older than the retention period, except held ones", async () => {
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    const heldUser = await makeUser();
    const author = await makeUser();
    const club = await makeCommunity(author);
    const heldPost = await makePost(author, club);
    await prisma.contentOrigin.deleteMany({});

    const heldUsers = await old(heldUser.id, crypto.randomUUID());
    await old(author.id, heldPost.id);
    await old(author.id, crypto.randomUUID());
    const recent = await prisma.contentOrigin.create({
      data: { action: "POST_CREATE", targetId: crypto.randomUUID(), userId: author.id, client: "WEB" },
    });

    expectOk(await setRecordLegalHold(admin.id, { kind: "USER", targetId: heldUser.id, hold: true, reason: "Police request 7" }));
    expectOk(await setRecordLegalHold(admin.id, { kind: "POST", targetId: heldPost.id, hold: true, reason: "Police request 8" }));
    expectFail(await setRecordLegalHold(admin.id, { kind: "POST", targetId: heldPost.id, hold: true, reason: "Again" }), "CONFLICT");
    expectFail(await setRecordLegalHold(admin.id, { kind: "USER", targetId: heldUser.id, hold: true, reason: "" }), "INVALID");

    expect(await expireActivityRecords()).toMatchObject({ deleted: 1 });
    expect((await prisma.contentOrigin.findMany()).map((r) => r.targetId).sort()).toEqual([heldUsers.targetId, heldPost.id, recent.targetId].sort());

    expectOk(await setRecordLegalHold(admin.id, { kind: "USER", targetId: heldUser.id, hold: false }));
    expect(expectOk(await listLegalHolds(admin.id)).map((h) => h.targetId)).toEqual([heldPost.id]);
    expect(await expireActivityRecords()).toMatchObject({ deleted: 1 });

    const log = await prisma.evidenceAccessLog.findMany({ where: { actorId: admin.id }, orderBy: { createdAt: "asc" } });
    expect(log.map((l) => l.action)).toEqual(["LEGAL_HOLD", "LEGAL_HOLD", "LEGAL_HOLD_RELEASE"]);
    expect(log[0].details).toMatchObject({ kind: "USER", reason: "Police request 7" });
  });
});

describe("data export", () => {
  it("gives users their own activity records", async () => {
    const author = await makeUser();
    const club = await makeCommunity(author);
    const post = await makePost(author, club);
    const other = await makeUser();
    await join(other, club);
    await makePost(other, club);

    const data = await collectUserData(author.id);
    const records = data!.files["activity-records.json"] as { action: string; id: string; ip: string }[];
    expect(records.map((r) => r.action).sort()).toEqual(["COMMUNITY_CREATE", "POST_CREATE"]);
    expect(records.find((r) => r.action === "POST_CREATE")).toMatchObject({ id: post.id, ip: TEST_ORIGIN.ip });
  });
});

describe("sign-ins (#266)", () => {
  const DAY = 86_400_000;
  const ago = (days: number) => new Date(Date.now() - days * DAY);
  const webSession = (userId: string, data: Record<string, unknown> = {}) =>
    prisma.webSession.create({ data: { userId, signInIp: "203.0.113.50", lastIp: "203.0.113.51", userAgent: "Firefox", ...data } });

  it("shows an account's sign-ins in the lookup and the CSV, and logs which were shown", async () => {
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    const user = await makeUser();
    const ended = await webSession(user.id, { createdAt: ago(3), revokedAt: ago(1), revokedReason: "LOGOUT", city: "Ankara", country: "Türkiye" });
    const app = await prisma.mobileSession.create({
      data: { userId: user.id, refreshTokenHash: "h", sessionVersion: 0, deviceName: "Pixel 8", platform: "ANDROID", signInIp: "198.51.100.1" },
    });

    const found = expectOk(await lookUpActivityRecords(admin.id, { q: `u/${user.username}`, reason: "Takeover report 12" }));
    expect(found.sessions.map((s) => [s.id, s.kind])).toEqual([
      [app.id, "mobile"],
      [ended.id, "web"],
    ]);
    expect(found.sessions[1]).toMatchObject({ client: "Firefox", signInIp: "203.0.113.50", place: "Ankara, Türkiye", endReason: "LOGOUT" });
    expect(found.sessions[0]).toMatchObject({ client: "Pixel 8 (android)", endedAt: null });

    const log = await prisma.evidenceAccessLog.findFirstOrThrow({ where: { actorId: admin.id } });
    expect(log.details).toMatchObject({ sessionIds: [app.id, ended.id] });

    const { csv } = expectOk(await exportActivityRecords(admin.id, { q: `u/${user.username}`, reason: "Takeover report 12" }));
    expect(csv).toContain(`"WEB_SIGN_IN","${ended.id}"`);
    expect(csv).toContain(`"APP_SIGN_IN","${app.id}"`);
  });

  it("deletes sign-ins that ended longer ago than the retention period, except a held account's", async () => {
    const admin = await makeUser();
    await makeGlobalModerator(admin);
    const user = await makeUser();
    const held = await makeUser();
    const oldEnded = await webSession(user.id, { createdAt: ago(900), lastUsedAt: ago(800), revokedAt: ago(800) });
    const oldIdle = await webSession(user.id, { createdAt: ago(900), lastUsedAt: ago(800) });
    const recentEnded = await webSession(user.id, { createdAt: ago(900), lastUsedAt: ago(100), revokedAt: ago(100) });
    const heldOld = await webSession(held.id, { createdAt: ago(900), lastUsedAt: ago(800), revokedAt: ago(800) });
    expectOk(await setRecordLegalHold(admin.id, { kind: "USER", targetId: held.id, hold: true, reason: "Court order 9" }));

    expect(await expireActivityRecords()).toMatchObject({ sessionsDeleted: 2 });
    const left = (await prisma.webSession.findMany()).map((s) => s.id).sort();
    expect(left).toEqual([recentEnded.id, heldOld.id].sort());
    expect(left).not.toContain(oldEnded.id);
    expect(left).not.toContain(oldIdle.id);
  });

  it("gives users their own sign-ins in Download your data, without the not-me token", async () => {
    const user = await makeUser();
    await webSession(user.id, { city: "İzmir", country: "Türkiye", network: "Turk Telekom", notMeTokenHash: "secret-hash" });

    const data = await collectUserData(user.id);
    const sessions = data!.files["sessions.json"] as Record<string, unknown>[];
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ kind: "web", signInIp: "203.0.113.50", place: "İzmir, Türkiye", network: "Turk Telekom", browser: "Firefox" });
    expect(JSON.stringify(sessions)).not.toContain("secret-hash");
  });
});

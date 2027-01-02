import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fromPlainText } from "@aresocial/shared/rich-text/plain-text";
import { prisma } from "@/lib/prisma";
import { addRule, sendInvite } from "@/lib/services/communities";
import { setCommentVote } from "@/lib/services/comments";
import { createEvent } from "@/lib/services/events";
import { createFlair } from "@/lib/services/flairs";
import { sendMessage } from "@/lib/services/messages";
import { removeComment, removePost, setCommunityOpen } from "@/lib/services/moderation";
import { setPostVote } from "@/lib/services/posts";
import { reportPost } from "@/lib/services/reports";
import { REFUSALS, RESTRICTIONS, WRITES, type Cell, type Outcome, type Refusal, type WriteName } from "../helpers/write-rules";
import { ctx, makeAppUser, request, tokenFor } from "./api-helpers";
import {
  ALL_PERMISSIONS,
  block,
  expectOk,
  hoursFromNow,
  join,
  makeComment,
  makeCommunity,
  makeModerator,
  makePost,
  makeUser,
  restrict,
} from "./factories";

/**
 * Every write against every restriction (#465), through the API route and the
 * server action that tests/helpers/write-rules.ts names. An allowed write
 * must change the database, a refused one must leave every table as it was.
 */

const browser = vi.hoisted(() => ({ user: null as object | null }));
vi.mock("@/auth", () => ({ auth: async () => (browser.user ? { user: browser.user } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

beforeEach(() => {
  browser.user = null;
});

const DOORS = ["api", "web"] as const;
type Door = (typeof DOORS)[number];
type Person = Awaited<ReturnType<typeof makeAppUser>>;

/** A community with its owner, a moderator with every permission, a member, and `other`: another moderator, who wrote what the writes are about. */
async function makePlace() {
  const [owner, moderator, member, other] = [await makeAppUser(), await makeAppUser(), await makeAppUser(), await makeAppUser()];
  const community = await makeCommunity(owner);
  await makeModerator(moderator, community, ALL_PERMISSIONS);
  await makeModerator(other, community, { canManagePosts: true });
  await join(member, community);
  return { owner, moderator, member, other, community };
}
type Place = Awaited<ReturnType<typeof makePlace>>;

/** One write, ready to be sent. What it needs exists already; the state is applied after this. */
type Prepared = {
  actor: Person;
  /** The person on the other side of a block. */
  other?: { id: string };
  /** For writes that end or change the whole community. */
  place?: Place;
  params?: Record<string, string>;
  body?: object;
  /** The server action's arguments. */
  web: unknown[];
  /** What only makes sense once the state applies. */
  afterState?: () => Promise<void>;
};

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

const inCommunity = ({ community }: Place) => ({ communityId: community.id, communityName: community.name });
const eventFields = { title: "Study night", description: "", startTime: hoursFromNow(24), endTime: hoursFromNow(26) };

async function eventBy(organiser: Person, p: Place) {
  return expectOk(await createEvent(organiser.id, { ...inCommunity(p), ...eventFields })).eventId;
}

async function inviteFor(p: Place) {
  const invitee = await makeAppUser();
  expectOk(await sendInvite(p.owner.id, { ...inCommunity(p), inviteeUsername: invitee.username }));
  return { invitee, invite: await prisma.communityInvite.findFirstOrThrow({ where: { inviteeId: invitee.id } }) };
}

/** A report about a post by someone who can be banned. */
async function reportIn(p: Place) {
  const author = await makeUser();
  await join(author, p.community);
  const post = await makePost(author, p.community);
  expectOk(await reportPost(p.owner.id, post.id, { category: "HATE" }));
  return prisma.report.findFirstOrThrow({ where: { postId: post.id } });
}

let names = 0;
async function ruleIn(p: Place) {
  const title = `Rule ${names++}`;
  expectOk(await addRule(p.owner.id, { ...inCommunity(p), title, description: "" }));
  return prisma.communityRule.findFirstOrThrow({ where: { title } });
}
async function flairIn(p: Place) {
  const name = `Flair ${names++}`;
  expectOk(await createFlair(p.owner.id, p.community.id, { name, colorHex: null }));
  return prisma.postFlair.findFirstOrThrow({ where: { name } });
}

/** Someone a moderator can act on. */
async function targetIn(p: Place, role: "member" | "moderator" = "member") {
  const target = await makeUser();
  if (role === "moderator") await makeModerator(target, p.community);
  else await join(target, p.community);
  return target;
}

const text = "Something new";
const doc = fromPlainText(text);

/** How to send each write. Called once for the API and once for the web, so each gets its own post, invite and so on. */
const PREPARE: Record<WriteName, (p: Place, door: Door) => Promise<Prepared>> = {
  "new post": async ({ member, community }) => {
    const fields = { title: "One more", body: text, communityId: community.id };
    return { actor: member, body: fields, web: [{}, form(fields)] };
  },
  "edit a post": async ({ member, community }) => {
    const { id } = await makePost(member, community);
    const fields = { title: "Edited", body: text };
    return { actor: member, params: { id }, body: fields, web: [form({ postId: id, ...fields })] };
  },
  "delete a post": async ({ member, community }) => {
    const { id } = await makePost(member, community);
    return { actor: member, params: { id }, web: [form({ postId: id })] };
  },
  "vote on a post": async ({ member, other, community }) => {
    const { id } = await makePost(other, community);
    return { actor: member, params: { id }, body: { value: 1 }, web: [id, 1] };
  },
  "take a post vote back": async ({ member, other, community }) => {
    const { id } = await makePost(other, community);
    expectOk(await setPostVote(member.id, id, 1));
    return { actor: member, params: { id }, body: { value: 0 }, web: [id, 0] };
  },
  "save a post": async ({ member, other, community }) => {
    const { id } = await makePost(other, community);
    return { actor: member, params: { id }, body: { saved: true }, web: [id, true] };
  },
  "new comment": async ({ member, other, community }) => {
    const { id } = await makePost(other, community);
    return { actor: member, params: { id }, body: { body: text }, web: [id, doc] };
  },
  "edit a comment": async ({ member, community }) => {
    const { id } = await makeComment(member, await makePost(member, community));
    return { actor: member, params: { id }, body: { body: text }, web: [id, doc] };
  },
  "delete a comment": async ({ member, community }) => {
    const { id } = await makeComment(member, await makePost(member, community));
    return { actor: member, params: { id }, web: [id] };
  },
  "vote on a comment": async ({ member, other, owner, community }) => {
    const { id } = await makeComment(other, await makePost(owner, community));
    return { actor: member, params: { id }, body: { value: 1 }, web: [id, 1] };
  },
  "take a comment vote back": async ({ member, other, owner, community }) => {
    const { id } = await makeComment(other, await makePost(owner, community));
    expectOk(await setCommentVote(member.id, id, 1));
    return { actor: member, params: { id }, body: { value: 0 }, web: [id, 0] };
  },
  "save a comment": async ({ member, other, owner, community }) => {
    const { id } = await makeComment(other, await makePost(owner, community));
    return { actor: member, params: { id }, body: { saved: true }, web: [id, true] };
  },
  join: async ({ community }) => ({
    actor: await makeAppUser(),
    params: { name: community.name },
    body: { member: true },
    web: [community.id, community.name],
  }),
  leave: async ({ community }) => {
    const actor = await makeAppUser();
    await join(actor, community);
    return { actor, params: { name: community.name }, body: { member: false }, web: [community.id, community.name] };
  },
  "send an invite": async (p) => {
    const invitee = await makeUser();
    return {
      actor: p.member,
      other: invitee,
      params: { name: p.community.name },
      body: { username: invitee.username },
      web: [form({ ...inCommunity(p), inviteeUsername: invitee.username! })],
    };
  },
  "accept an invite": async (p) => {
    const { invitee, invite } = await inviteFor(p);
    return { actor: invitee, params: { id: invite.id }, body: { accept: true }, web: [invite.id, true] };
  },
  "decline an invite": async (p) => {
    const { invitee, invite } = await inviteFor(p);
    return { actor: invitee, params: { id: invite.id }, body: { accept: false }, web: [invite.id, false] };
  },
  RSVP: async (p) => {
    const id = await eventBy(p.other, p);
    return { actor: p.member, params: { id }, body: { going: true }, web: [id, p.community.name, true] };
  },
  "cancel an RSVP": async (p) => {
    const id = await eventBy(p.other, p);
    // A ban cancels the RSVPs made before it (#401); one from before that rule can still be there.
    const afterState = async () => {
      await prisma.eventParticipant.create({ data: { eventId: id, userId: p.member.id } });
    };
    return { actor: p.member, params: { id }, body: { going: false }, web: [id, p.community.name, false], afterState };
  },
  "report a post": async ({ member, other, community }) => {
    const { id } = await makePost(other, community);
    return { actor: member, body: { kind: "post", id, category: "HATE" }, web: [{ kind: "post", postId: id }, { category: "HATE" }] };
  },
  "report a comment": async ({ member, other, owner, community }) => {
    const { id } = await makeComment(other, await makePost(owner, community));
    return { actor: member, body: { kind: "comment", id, category: "HATE" }, web: [{ kind: "comment", commentId: id }, { category: "HATE" }] };
  },
  "send a message": async ({ member, other }) => ({ actor: member, body: { to: other.id, body: text }, web: [other.id, text] }),
  "reply to a message": async ({ member, other }) => {
    const { message } = expectOk(await sendMessage(other.id, member.id, "Hello"));
    const { conversationId: id } = await prisma.message.findUniqueOrThrow({ where: { id: message.id } });
    return { actor: member, params: { id }, body: { body: text }, web: [id, text] };
  },
  "create an event": async (p) => ({
    actor: p.moderator,
    params: { name: p.community.name },
    body: eventFields,
    web: [form({ ...inCommunity(p), ...eventFields })],
  }),

  "remove a post": async ({ moderator, other, community }) => {
    const { id } = await makePost(other, community);
    return { actor: moderator, params: { name: community.name, id }, body: { reason: "Spam" }, web: [id, community.id, "Spam"] };
  },
  "remove a comment": async ({ moderator, other, community }) => {
    const { id } = await makeComment(other, await makePost(other, community));
    return { actor: moderator, params: { name: community.name, id }, body: { reason: "Spam" }, web: [id, community.id, "Spam"] };
  },
  "restore a post": async ({ moderator, other, owner, community }) => {
    const { id } = await makePost(other, community);
    expectOk(await removePost(owner.id, id, community.id, "Spam"));
    return { actor: moderator, params: { name: community.name, id }, body: { reason: "Mistake" }, web: ["post", id, community.id, "Mistake"] };
  },
  "restore a comment": async ({ moderator, other, owner, community }) => {
    const { id } = await makeComment(other, await makePost(other, community));
    expectOk(await removeComment(owner.id, id, community.id, "Spam"));
    return { actor: moderator, params: { name: community.name, id }, body: { reason: "Mistake" }, web: ["comment", id, community.id, "Mistake"] };
  },
  "pin a post": async ({ moderator, other, community }) => {
    const { id } = await makePost(other, community);
    // Unpinning: there is only room for a few pins, and events take them.
    await prisma.post.update({ where: { id }, data: { isPinned: true } });
    return { actor: moderator, params: { name: community.name, id }, body: { pinned: false }, web: [id, community.id, false] };
  },
  "change a post's flair": async (p) => {
    const { moderator, other, community } = p;
    const { id } = await makePost(other, community);
    const flair = await flairIn(p);
    return { actor: moderator, params: { name: community.name, id }, body: { flairId: flair.id }, web: [id, community.id, flair.id] };
  },
  "hide a link preview": async ({ moderator, other, community }) => {
    const { id } = await makePost(other, community);
    await prisma.post.update({ where: { id }, data: { linkUrl: "https://example.com/" } });
    return { actor: moderator, params: { name: community.name, id }, body: { hidden: true }, web: [id, community.id, true] };
  },
  "resolve a report": async (p) => {
    const { id } = await reportIn(p);
    return { actor: p.moderator, params: { name: p.community.name, id }, body: { decision: "resolve" }, web: [id, p.community.id] };
  },
  "dismiss a report": async (p) => {
    const { id } = await reportIn(p);
    return { actor: p.moderator, params: { name: p.community.name, id }, body: { decision: "dismiss" }, web: [id, p.community.id] };
  },
  "resolve a report with a ban": async (p) => {
    const { id } = await reportIn(p);
    return {
      actor: p.moderator,
      params: { name: p.community.name, id },
      body: { decision: "resolve", action: "ban", reason: "Threats" },
      web: [id, p.community.id, "ban", "Threats"],
    };
  },
  "mute someone": async (p) => {
    const { username } = await targetIn(p);
    return { actor: p.moderator, params: { name: p.community.name }, body: { username, type: "MUTE", days: 1 }, web: [username, p.community.id, undefined, 1] };
  },
  "ban someone": async (p) => {
    const { username } = await targetIn(p);
    return { actor: p.moderator, params: { name: p.community.name }, body: { username, type: "BAN", reason: "Threats" }, web: [username, p.community.id, "Threats"] };
  },
  "lift a restriction": async (p) => {
    const target = await targetIn(p);
    await restrict("MUTE", p.owner, target, p.community);
    const { id } = await prisma.communityRestriction.findFirstOrThrow({ where: { userId: target.id } });
    return { actor: p.moderator, params: { name: p.community.name, id }, web: [id, p.community.id] };
  },
  "add a rule": async (p) => {
    const fields = { title: "Be kind", description: "Always" };
    return { actor: p.moderator, params: { name: p.community.name }, body: fields, web: [form({ ...inCommunity(p), ...fields })] };
  },
  "change a rule": async (p) => {
    const { id } = await ruleIn(p);
    const fields = { title: "Be kinder", description: "Always" };
    return { actor: p.moderator, params: { name: p.community.name, id }, body: fields, web: [id, p.community.id, fields] };
  },
  "delete a rule": async (p) => {
    const { id } = await ruleIn(p);
    return { actor: p.moderator, params: { name: p.community.name, id }, web: [id, p.community.id] };
  },
  "reorder the rules": async () => {
    const place = await makePlace();
    const ids = [(await ruleIn(place)).id, (await ruleIn(place)).id].reverse();
    return { actor: place.moderator, place, params: { name: place.community.name }, body: { ids }, web: [ids, place.community.id, place.community.name] };
  },
  "add a flair": async (p, door) => {
    const fields = { name: `New ${door}`, colorHex: null };
    return { actor: p.moderator, params: { name: p.community.name }, body: fields, web: [p.community.id, fields] };
  },
  "change a flair": async (p, door) => {
    const { id } = await flairIn(p);
    const fields = { name: `Changed ${door}` };
    return { actor: p.moderator, params: { name: p.community.name, id }, body: fields, web: [p.community.id, id, fields] };
  },
  "delete a flair": async (p) => {
    const { id } = await flairIn(p);
    return { actor: p.moderator, params: { name: p.community.name, id }, web: [p.community.id, id] };
  },
  "reorder the flairs": async () => {
    const place = await makePlace();
    const ids = [(await flairIn(place)).id, (await flairIn(place)).id].reverse();
    return { actor: place.moderator, place, params: { name: place.community.name }, body: { ids }, web: [place.community.id, ids] };
  },
  "require a flair": async () => {
    const place = await makePlace();
    await flairIn(place);
    return { actor: place.moderator, place, params: { name: place.community.name }, body: { required: true }, web: [place.community.id, true] };
  },

  "add a moderator": async (p) => {
    const { username } = await targetIn(p);
    return {
      actor: p.owner,
      params: { name: p.community.name },
      body: { username, permissions: ALL_PERMISSIONS },
      web: [username, p.community.id, ALL_PERMISSIONS],
    };
  },
  "change a moderator": async (p) => {
    const { id: userId } = await targetIn(p, "moderator");
    return { actor: p.owner, params: { name: p.community.name, userId }, body: { permissions: ALL_PERMISSIONS }, web: [userId, p.community.id, ALL_PERMISSIONS] };
  },
  "remove a moderator": async (p) => {
    const { id: userId } = await targetIn(p, "moderator");
    return { actor: p.owner, params: { name: p.community.name, userId }, web: [userId, p.community.id] };
  },
  "close the community": async () => {
    const place = await makePlace();
    return { actor: place.owner, place, params: { name: place.community.name }, body: { closed: true }, web: [place.community.id] };
  },
  "reopen the community": async () => {
    const place = await makePlace();
    await close(place);
    return { actor: place.owner, place, params: { name: place.community.name }, body: { closed: false }, web: [place.community.id] };
  },
  "hand the community over": async () => {
    const place = await makePlace();
    const { username } = place.member;
    return { actor: place.owner, place, params: { name: place.community.name }, body: { username }, web: [place.community.id, username] };
  },
  "delete the community": async () => {
    const place = await makePlace();
    return { actor: place.owner, place, params: { name: place.community.name }, body: { confirmName: place.community.name }, web: [place.community.id] };
  },
};

// ─── States ───────────────────────────────────────────────────────────────────

async function close({ owner, community }: Place) {
  const { status } = await prisma.community.findUniqueOrThrow({ where: { id: community.id } });
  if (status !== "CLOSED") expectOk(await setCommunityOpen(owner.id, community.id, false));
}

type Subject = { actor: Person; other: { id: string }; place: Place };

/** Puts the person, or the community, in the state. */
const APPLY = {
  nothing: async () => {},
  // The owner can't be banned, so their writes have no cell here.
  banned: ({ actor, place }: Subject) => restrict("BAN", place.owner, actor, place.community),
  muted: ({ actor, place }: Subject) => restrict("MUTE", actor.id === place.owner.id ? place.moderator : place.owner, actor, place.community),
  blocked: ({ actor, other }: Subject) => block(actor, other),
  blockedBy: ({ actor, other }: Subject) => block(other, actor),
  closed: ({ place }: Subject) => close(place),
  deletion: async ({ actor }: Subject) => {
    await prisma.user.update({ where: { id: actor.id }, data: { deletionScheduledAt: new Date(hoursFromNow(24)) } });
  },
};
type State = keyof typeof APPLY;

/** What applying the state to this write touches; writes that share it get it once. */
const subjectKey = (state: State, { actor, other, place }: Subject) =>
  state === "closed" ? place.community.id : state.startsWith("blocked") ? `${actor.id} ${other.id}` : `${actor.id} ${place.community.id}`;

function cellFor(name: WriteName, state: State): Cell {
  if (state === "nothing") return "allowed";
  return state === "deletion" ? "deletion" : WRITES[name].cells[state];
}

// ─── Sending ──────────────────────────────────────────────────────────────────

type Answer = { code: string | null; text: string } | null;
const SRC = path.resolve(__dirname, "../../src");

async function sendToApi(route: string, { params = {}, body }: Prepared, token: string): Promise<Answer> {
  const [method, url] = route.split(" ") as [string, string];
  const file = path.join(SRC, "app/api/v1", url.replace(/\{(\w+)\}/g, "[$1]"), "route.ts");
  const handler = (await import(/* @vite-ignore */ file))[method];
  const init = { method, ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) };
  const response: Response = await handler(request(`/api/v1${url.replace(/\{(\w+)\}/g, (_, key) => params[key]!)}`, { token }, init), ctx(params));
  if (response.ok) return null;
  const { error } = await response.json();
  return { code: error.code, text: error.message };
}

async function sendToAction(action: string, { actor, web }: Prepared): Promise<Answer> {
  const [file, name] = action.split(" ") as [string, string];
  const { id, deletionScheduledAt } = await prisma.user.findUniqueOrThrow({ where: { id: actor.id } });
  browser.user = { id, deletionScheduledAt };
  const answer = await (await import(/* @vite-ignore */ path.join(SRC, "actions", file)))[name](...web);
  return answer.error ? { code: null, text: answer.error } : null;
}

/** The name of the refusal, or the answer itself when the table has no such refusal. */
function outcomeOf(answer: Answer, expected: Outcome): string {
  if (!answer) return "allowed";
  const fits = (name: Refusal) =>
    REFUSALS[name].text.test(answer.text) && (answer.code === null || (REFUSALS[name].codes as readonly string[]).includes(answer.code));
  const found = expected in REFUSALS && fits(expected as Refusal) ? expected : (Object.keys(REFUSALS) as Refusal[]).find(fits);
  return found ?? `${answer.code ?? "refused"}: ${answer.text}`;
}

let tables: string[] | undefined;
/** A fingerprint of every table's rows. */
async function snapshot(): Promise<Map<string, string>> {
  tables ??= (
    await prisma.$queryRaw<{ name: string }[]>`SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  ).map((t) => t.name);
  const rows = await prisma.$queryRawUnsafe<{ name: string; hash: string }[]>(
    tables.map((t) => `SELECT '${t}' AS name, COALESCE(md5(string_agg(md5(r::text), '' ORDER BY md5(r::text))), '') AS hash FROM "${t}" r`).join(" UNION ALL ")
  );
  return new Map(rows.map((r) => [r.name, r.hash]));
}

// ─── The table ────────────────────────────────────────────────────────────────

describe("every write, for someone", () => {
  const states: [string, State][] = [
    ["with no restriction", "nothing"],
    ...RESTRICTIONS.map((state): [string, State] => [
      { banned: "banned", muted: "muted", blocked: "who blocked the other person", blockedBy: "the other person blocked", closed: "in a closed community" }[state],
      state,
    ]),
    ["whose account waits for deletion", "deletion"],
  ];

  it.each(states)("%s", { timeout: 120_000 }, async (_, state) => {
    const shared = await makePlace();
    const tokens = new Map<string, string>();
    const writes: { name: WriteName; door: Door; expected: Outcome; prepared: Prepared }[] = [];
    const subjects = new Map<string, Subject>();

    for (const name of Object.keys(WRITES) as WriteName[]) {
      const cell = cellFor(name, state);
      const expected = typeof cell === "object" ? cell.today : cell;
      if (expected === "n/a") continue;
      for (const door of DOORS) {
        const prepared = await PREPARE[name](shared, door);
        const { actor, place = shared, other = place.other } = prepared;
        if (door === "api" && !tokens.has(actor.id)) tokens.set(actor.id, await tokenFor(actor));
        subjects.set(subjectKey(state, { actor, other, place }), { actor, other, place });
        writes.push({ name, door, expected, prepared });
      }
    }
    for (const subject of subjects.values()) await APPLY[state](subject);
    for (const { prepared } of writes) await prepared.afterState?.();

    const actual: Record<string, string> = {};
    const wanted: Record<string, string> = {};
    let before = await snapshot();
    for (const { name, door, expected, prepared } of writes) {
      const answer = await (door === "api"
        ? sendToApi(WRITES[name].api, prepared, tokens.get(prepared.actor.id)!)
        : sendToAction(WRITES[name].action, prepared));
      const after = await snapshot();
      const changed = [...after.keys()].filter((table) => after.get(table) !== before.get(table));
      before = after;

      const key = `${name} (${door})`;
      const outcome = outcomeOf(answer, expected);
      wanted[key] = expected;
      if (outcome === "allowed") actual[key] = changed.length ? "allowed" : "allowed, but nothing was saved";
      else actual[key] = changed.length ? `${outcome}, but ${changed.join(", ")} changed` : outcome;
    }
    expect(actual).toEqual(wanted);
  });
});

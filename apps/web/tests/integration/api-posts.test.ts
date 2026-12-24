import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { POST as createRoute } from "@/app/api/v1/posts/route";
import { DELETE as deleteRoute, GET as getRoute, PATCH as editRoute } from "@/app/api/v1/posts/[id]/route";
import { GET as statusRoute, POST as uploadRoute } from "@/app/api/v1/media/uploads/route";
import { POST as completeRoute } from "@/app/api/v1/media/uploads/[id]/complete/route";
import { POST as previewRoute } from "@/app/api/v1/link-previews/route";
import { GET as previewStateRoute } from "@/app/api/v1/link-previews/[id]/route";
import { GET as communitiesRoute } from "@/app/api/v1/me/communities/route";
import type { JoinedCommunity, LinkPreviewState, UploadStatus, UploadTicket } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { BODY_LOST_MESSAGE } from "@aresocial/shared/validations/post";
import { toPlainText } from "@aresocial/shared/rich-text/plain-text";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { MAX_BODY_BYTES, POST_BODY_LIMIT } from "@/lib/api/respond";
import { join, makeCommunity, makeImageUpload, makePost } from "./factories";
import { ctx, errorCode, json, makeAppUser, patchJson, postJson, request, tokenFor } from "./api-helpers";

/**
 * Posting over the API (#180): the composer's endpoints. Storage and the job
 * queue are fakes; everything else (rules, database) is real.
 */

const uploaded = vi.hoisted(() => new Map<string, number>());
// Photos are only shown with a public address for their renditions.
process.env.MEDIA_PUBLIC_BASE_URL = "https://media.test";

vi.mock("@/lib/media/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/storage")>()),
  presignUpload: vi.fn(async (key: string, contentType: string) => ({
    url: `https://s3.test/uploads/${key}?signed`,
    headers: { "Content-Type": contentType },
    expiresIn: 300,
  })),
  headUpload: vi.fn(async (key: string) => (uploaded.has(key) ? { size: uploaded.get(key)! } : null)),
  deleteUploads: vi.fn(async () => {}),
}));
vi.mock("@/lib/media/queue", () => ({
  enqueueProcessMedia: vi.fn(async () => {}),
  enqueueLinkPreview: vi.fn(async () => {}),
  enqueueRelocateMedia: vi.fn(async () => {}),
}));
vi.mock("@/lib/media/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/config")>()),
  isMediaConfigured: () => true,
}));

const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

async function setup() {
  const author = await makeAppUser();
  const community = await makeCommunity(author);
  return { author, community, token: await tokenFor(author) };
}

const create = (body: unknown, token?: string) => createRoute(postJson("/api/v1/posts", body, { token }));
const get = (id: string, token?: string) => getRoute(request(`/api/v1/posts/${id}`, { token }), ctx({ id }));
const edit = (id: string, body: unknown, token?: string) => editRoute(patchJson(`/api/v1/posts/${id}`, body, { token }), ctx({ id }));
const remove = (id: string, token?: string) => deleteRoute(request(`/api/v1/posts/${id}`, { token }, { method: "DELETE" }), ctx({ id }));

describe("POST /api/v1/posts", () => {
  it("creates a post in a community you joined, with a rich-text body", async () => {
    const { author, community, token } = await setup();
    const post = await json<FeedPostData>(
      await create({ title: "Hello from the app", content: doc("First post"), bodyLength: 10, communityId: community.id }, token),
      201
    );
    expect(post).toMatchObject({ title: "Hello from the app", body: "First post", communityName: community.name, authorId: author.id, myVote: 1 });
    expect(post.content).toEqual(doc("First post"));
  });

  it("uses the web's rules and messages", async () => {
    const { community, token } = await setup();
    const outsider = await makeCommunity(await makeAppUser());
    const fail = async (body: unknown, status: number) => (await json<{ error: { message: string } }>(await create(body, token), status)).error.message;

    expect(await fail({ title: "Hi", communityId: community.id }, 400)).toBe("Title must be at least 3 characters.");
    expect(await fail({ title: "Lost body", bodyLength: 12, communityId: community.id }, 400)).toBe(BODY_LOST_MESSAGE);
    expect(await fail({ title: "Not a member", communityId: outsider.id }, 403)).toBe("You are not a member of that community.");
    expect(await fail({ title: "A video", communityId: community.id, media: { kind: "video", uploadId: crypto.randomUUID() } }, 400)).toMatch(
      /video|not valid/i
    );
  });

  it("needs a signed-in account", async () => {
    const { community } = await setup();
    expect(await errorCode(await create({ title: "Guest post", communityId: community.id }), 401)).toBe("UNAUTHORIZED");
  });

  it("attaches ready photos, and refuses someone else's", async () => {
    const { author, community, token } = await setup();
    const photo = await makeImageUpload(author);
    const post = await json<FeedPostData>(
      await create({ title: "With a photo", communityId: community.id, media: { kind: "photos", uploadIds: [photo.id] } }, token),
      201
    );
    expect(post.media).toMatchObject({ kind: "photos" });

    const stranger = await makeImageUpload(await makeAppUser());
    expect(
      await errorCode(await create({ title: "Not mine", communityId: community.id, media: { kind: "photos", uploadIds: [stranger.id] } }, token), 400)
    ).toBe("INVALID");
  });
});

describe("post body size (#211)", () => {
  /** A short post whose links carry long addresses: valid, but far over 16 KB of JSON. */
  const linkHeavy = (links: number) => ({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: Array.from({ length: links }, (_, i) => ({
          type: "text",
          text: `source ${i} `,
          marks: [{ type: "link", attrs: { href: `https://example.com/${"a".repeat(1500)}?n=${i}` } }],
        })),
      },
    ],
  });

  it("accepts a valid post bigger than the general 16 KB limit, when created and when edited", async () => {
    const { community, token } = await setup();
    const content = linkHeavy(40);
    const bodyLength = toPlainText(content as RichTextDoc).length;
    expect(JSON.stringify(content).length).toBeGreaterThan(MAX_BODY_BYTES * 3);

    const post = await json<FeedPostData>(await create({ title: "Reading list", content, bodyLength, communityId: community.id }, token), 201);
    expect(post.body).toContain("source 39");
    const edited = await json<FeedPostData>(await edit(post.id, { title: "Reading list v2", content, bodyLength }, token), 200);
    expect(edited.title).toBe("Reading list v2");
  });

  it("refuses a body over the post limit with a message that says why", async () => {
    const { community, token } = await setup();
    const content = linkHeavy(100);
    expect(JSON.stringify(content).length).toBeGreaterThan(POST_BODY_LIMIT.maxBodyBytes);
    const response = await create({ title: "Too much", content, bodyLength: 900, communityId: community.id }, token);
    const body = await json<{ error: { code: string; message: string } }>(response, 400);
    expect(body.error).toEqual({ code: "INVALID", message: POST_BODY_LIMIT.tooLargeMessage });
  });
});

describe("blank space (#443)", () => {
  const messy = (text: string) => {
    const blank = { type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text: "\n\n\n" }] };
    return { type: "doc", content: [{ type: "paragraph" }, ...doc(text).content, blank, { type: "paragraph" }] };
  };
  const stored = async (id: string) => (await prisma.post.findUniqueOrThrow({ where: { id }, select: { content: true } })).content;

  it("is not saved with new and edited posts, and is left out of posts stored before", async () => {
    const { community, token } = await setup();
    const post = await json<FeedPostData>(await create({ title: "Hello", content: messy("First"), bodyLength: 5, communityId: community.id }, token), 201);
    expect(await stored(post.id)).toEqual(doc("First"));
    await json<FeedPostData>(await edit(post.id, { title: "Hello", content: messy("Second"), bodyLength: 6 }, token), 200);
    expect(await stored(post.id)).toEqual(doc("Second"));

    await prisma.post.update({ where: { id: post.id }, data: { content: messy("Old") } });
    expect((await json<FeedPostData>(await get(post.id), 200)).content).toEqual(doc("Old"));
  });
});

describe("PATCH and DELETE /api/v1/posts/{id}", () => {
  it("edits your own post, keeping media unless it's sent", async () => {
    const { author, community, token } = await setup();
    const created = await json<FeedPostData>(
      await create({ title: "Original", communityId: community.id, media: { kind: "link", url: "https://example.com/a" } }, token),
      201
    );
    const edited = await json<FeedPostData>(await edit(created.id, { title: "Edited title", content: doc("New body"), bodyLength: 8 }, token), 200);
    expect(edited).toMatchObject({ id: created.id, title: "Edited title", body: "New body", media: { kind: "link" } });

    const noMedia = await json<FeedPostData>(await edit(created.id, { title: "Edited title", media: null }, token), 200);
    expect(noMedia.media).toBeNull();
    expect(await prisma.postEditHistory.count({ where: { postId: created.id } })).toBe(2);
    expect(author.id).toBe(edited.authorId);
  });

  it("refuses other people's posts", async () => {
    const { author, community } = await setup();
    const post = await makePost(author, community);
    const other = await makeAppUser();
    await join(other, community);
    const otherToken = await tokenFor(other);
    expect(await errorCode(await edit(post.id, { title: "Hijacked" }, otherToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await remove(post.id, otherToken), 403)).toBe("FORBIDDEN");
  });

  it("deletes your own post, which is then gone", async () => {
    const { author, community, token } = await setup();
    const post = await makePost(author, community);
    expect(await json(await remove(post.id, token), 204)).toBeNull();
    expect(await errorCode(await get(post.id, token), 404)).toBe("NOT_FOUND");
  });

  it("answers 404 for a post id that isn't one", async () => {
    const { token } = await setup();
    expect(await errorCode(await edit("not-a-uuid", { title: "Edited" }, token), 404)).toBe("NOT_FOUND");
  });
});

describe("/api/v1/media/uploads", () => {
  const upload = (body: unknown, token?: string) => uploadRoute(postJson("/api/v1/media/uploads", body, { token }));
  const complete = (id: string, token?: string) =>
    completeRoute(request(`/api/v1/media/uploads/${id}/complete`, { token }, { method: "POST" }), ctx({ id }));
  const statuses = (ids: string, token?: string) => statusRoute(request("/api/v1/media/uploads", { token, query: { ids } }));

  it("gives a ticket, takes the finished upload, and reports every status in one call", async () => {
    const { author, token } = await setup();
    const ticket = await json<UploadTicket>(await upload({ purpose: "POST_IMAGE", mimeType: "image/png", size: 1234 }, token), 201);
    expect(ticket.uploadUrl).toContain("https://s3.test/uploads/");
    expect(ticket.headers).toEqual({ "Content-Type": "image/png" });

    // Not uploaded yet.
    expect(await errorCode(await complete(ticket.id, token), 400)).toBe("INVALID");
    const row = await prisma.media.findUniqueOrThrow({ where: { id: ticket.id } });
    uploaded.set(row.sourceKey, 1234);
    expect(await json<UploadStatus>(await complete(ticket.id, token), 200)).toMatchObject({ id: ticket.id, status: "processing" });

    const ready = await makeImageUpload(author);
    const list = await json<UploadStatus[]>(await statuses(`${ticket.id},${ready.id}`, token), 200);
    expect(Object.fromEntries(list.map((s) => [s.id, s.status]))).toEqual({ [ticket.id]: "processing", [ready.id]: "ready" });
  });

  it("uses the web's type checks, and keeps uploads private to their owner", async () => {
    const { token } = await setup();
    expect(await errorCode(await upload({ purpose: "POST_IMAGE", mimeType: "image/svg+xml", size: 10 }, token), 400)).toBe("INVALID");
    const theirs = await makeImageUpload(await makeAppUser());
    expect(await json<UploadStatus[]>(await statuses(theirs.id, token), 200)).toEqual([]);
    expect(await errorCode(await complete(theirs.id, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await statuses("", token), 400)).toBe("INVALID");
  });
});

describe("/api/v1/link-previews", () => {
  it("starts a preview for a link and reports its state", async () => {
    const { token } = await setup();
    const state = await json<LinkPreviewState>(await previewRoute(postJson("/api/v1/link-previews", { url: "https://example.com/page" }, { token })), 200);
    expect(state).toMatchObject({ status: "pending", preview: null });
    const again = await json<LinkPreviewState>(await previewStateRoute(request(`/api/v1/link-previews/${state.id}`, { token }), ctx({ id: state.id })), 200);
    expect(again.id).toBe(state.id);
  });

  it("refuses links that aren't http(s)", async () => {
    const { token } = await setup();
    const body = await json<{ error: { message: string } }>(
      await previewRoute(postJson("/api/v1/link-previews", { url: "javascript:alert(1)" }, { token })),
      400
    );
    expect(body.error.message).toBe("Enter a valid http(s) link.");
  });
});

describe("GET /api/v1/me/communities", () => {
  it("lists the communities you joined, newest first", async () => {
    const { author, community, token } = await setup();
    const other = await makeCommunity(await makeAppUser());
    await join(author, other);
    const list = await json<JoinedCommunity[]>(await communitiesRoute(request("/api/v1/me/communities", { token })), 200);
    expect(list).toEqual([
      { id: other.id, name: other.name },
      { id: community.id, name: community.name },
    ]);
  });
});

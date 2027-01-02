import { expect } from "vitest";
import { prisma } from "@/lib/prisma";
import { createCommunity } from "@/lib/services/communities";
import { createPost } from "@/lib/services/posts";
import { createComment } from "@/lib/services/comments";
import { restrictUser } from "@/lib/services/moderation";
import type { ServiceResult } from "@/lib/services/result";
import { encryptSecret } from "@/lib/two-factor/crypto";

/**
 * Builders for test data. Communities, posts and comments go through the
 * real services so their side effects (memberships, self-votes) match
 * production; users and moderator records are written directly.
 */

/** The sign-up form's required agreements (#308), ticked. Spread into a register body. */
export const AGREED = { acceptTerms: true, acknowledgePrivacy: true } as const;

let seq = 0;
const next = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

export async function makeUser(
  overrides: { username?: string | null; email?: string; passwordHash?: string | null; mustChooseUsername?: boolean } = {},
) {
  const id = next();
  return prisma.user.create({
    data: {
      // `null` makes an account that hasn't finished onboarding.
      username: overrides.username === undefined ? `user_${id}` : overrides.username,
      mustChooseUsername: overrides.mustChooseUsername ?? false,
      email: overrides.email ?? `user_${id}@example.test`,
      emailVerified: new Date(),
      passwordHash: overrides.passwordHash ?? null,
    },
  });
}

/** A service result, or an API result (`/api/v1`, #160): same shape, wider error codes. */
type AnyResult<T> = ServiceResult<T> | { ok: true; data: T } | { ok: false; code: string; error: string };

/** Unwraps a successful service result, failing the test otherwise. */
export function expectOk<T>(result: AnyResult<T>): T {
  if (!result.ok) expect.fail(`Expected ok, got ${result.code}: ${result.error}`);
  return result.data;
}

/** Narrows a failed service result; use with `toMatchObject({ code })`. */
export function expectFail<T>(result: AnyResult<T>, code: string) {
  expect(result).toMatchObject({ ok: false, code });
}

/** A community owned by `owner` (who is also its full-permission moderator). */
export async function makeCommunity(owner: { id: string }, name = `c_${next()}`.slice(0, 21)) {
  expectOk(await createCommunity(owner.id, { name, description: "Test community", isNsfw: false }));
  return prisma.community.findUniqueOrThrow({ where: { name } });
}

export async function join(user: { id: string }, community: { id: string }) {
  await prisma.communityMember.create({ data: { userId: user.id, communityId: community.id } });
}

export const NO_PERMISSIONS = { canManagePosts: false, canRestrictUsers: false, canManageSettings: false };
export const ALL_PERMISSIONS = { canManagePosts: true, canRestrictUsers: true, canManageSettings: true };

/** Joins `user` to the community and makes them a moderator with `permissions`. */
export async function makeModerator(
  user: { id: string },
  community: { id: string },
  permissions: Partial<typeof ALL_PERMISSIONS> = {}
) {
  await join(user, community);
  await prisma.communityModerator.create({
    data: { userId: user.id, communityId: community.id, ...NO_PERMISSIONS, ...permissions },
  });
}

/** A global moderator who can use the tools: with an authenticator app (#348), unless `withAuthenticator` is false. */
export async function makeGlobalModerator(user: { id: string }, { withAuthenticator = true } = {}) {
  await prisma.globalModerator.create({ data: { userId: user.id, permissions: {} } });
  if (withAuthenticator) await addAuthenticatorApp(user);
}

/** A test-only authenticator secret (base32). Codes come from totpCode(TEST_TOTP_SECRET, step). */
export const TEST_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

/** Turns 2FA on with a confirmed authenticator app, without the setup flow. */
export async function addAuthenticatorApp(user: { id: string }, secret = TEST_TOTP_SECRET) {
  await prisma.twoFactorMethod.create({
    data: { userId: user.id, type: "TOTP", secretEncrypted: encryptSecret(secret), confirmedAt: new Date() },
  });
  await prisma.user.update({ where: { id: user.id }, data: { twoFactorEnabledAt: new Date() } });
}

export async function makePost(author: { id: string }, community: { id: string }, title = "A test post") {
  const { postId } = expectOk(await createPost(author.id, { title, body: "Body", communityId: community.id }));
  return prisma.post.findUniqueOrThrow({ where: { id: postId } });
}

export async function makeComment(
  author: { id: string },
  post: { id: string },
  body = "A test comment",
  parentCommentId?: string
) {
  const { commentId } = expectOk(await createComment(author.id, { postId: post.id, body, parentCommentId }));
  return prisma.comment.findUniqueOrThrow({ where: { id: commentId } });
}

/** `moderator` bans or mutes `target`, through the real service: a ban also ends the membership (#401). */
export async function restrict(
  type: "BAN" | "MUTE",
  moderator: { id: string },
  target: { username: string | null },
  community: { id: string }
) {
  expectOk(await restrictUser(moderator.id, { targetUsername: target.username!, communityId: community.id, type, reason: "Test" }));
}

/** `blocker` blocks `blocked`. */
export async function block(blocker: { id: string }, blocked: { id: string }) {
  await prisma.userBlock.create({ data: { blockerId: blocker.id, blockedId: blocked.id } });
}

/** Timestamps relative to now, as ISO strings. */
export const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

/**
 * An image upload as the media worker leaves it (READY by default), with
 * renditions under the real key layout. No storage is touched.
 */
export async function makeImageUpload(
  owner: { id: string },
  { purpose = "POST_IMAGE", status = "READY" }: { purpose?: "POST_IMAGE" | "AVATAR" | "BANNER"; status?: "PENDING" | "PROCESSING" | "READY" | "FAILED" } = {}
) {
  const id = crypto.randomUUID();
  const dir = { POST_IMAGE: "posts", AVATAR: "avatars", BANNER: "banners" }[purpose];
  const variant = (name: string, width: number, height: number) => ({
    key: `${dir}/${id}/${name}.webp`,
    width,
    height,
    bytes: 1000,
    mime: "image/webp",
  });
  return prisma.media.create({
    data: {
      id,
      userId: owner.id,
      purpose,
      type: "IMAGE",
      status,
      sourceKey: `uploads/${owner.id}/${id}`,
      declaredMime: "image/jpeg",
      declaredSize: 1000,
      ...(status === "READY" && {
        width: 2048,
        height: 1536,
        detectedMime: "image/jpeg",
        variants: { sm: variant("sm", 640, 480), md: variant("md", 1280, 960), lg: variant("lg", 2048, 1536) },
        storedBytes: 3000,
        processedAt: new Date(),
      }),
    },
  });
}

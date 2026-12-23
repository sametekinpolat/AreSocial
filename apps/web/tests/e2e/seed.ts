import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createCommunity } from "@/lib/services/communities";
import { createPost } from "@/lib/services/posts";
import { setFallbackOrigin, SYSTEM_ORIGIN } from "@/lib/origin";
import { codeHash, encryptSecret, hashToken } from "@/lib/two-factor/crypto";
import {
  ADMIN_TOTP_SECRET,
  ADMIN_TRUSTED_DEVICE_TOKEN,
  COMMUNITY,
  E2E_PASSWORD,
  MODERATOR_WITHOUT_2FA,
  PHOTO_POST,
  PROVISIONED,
  RENAME_REQUIRED,
  TWO_FACTOR_EMAIL,
  TWO_FACTOR_LOCKED_OUT,
  TWO_FACTOR_NEW,
  TWO_FACTOR_RECOVERY,
  TWO_FACTOR_RECOVERY_CODES,
  USERS,
  WELCOME_POST,
} from "./data";

// Seeded posts and communities get a ContentOrigin row like any other (#267).
setFallbackOrigin(SYSTEM_ORIGIN);

/**
 * Resets the e2e database to a known state. Run by Playwright's global
 * setup with DATABASE_URL already pointing at the e2e database.
 */
async function main() {
  const [{ db }] = await prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
  if (!/test|e2e/i.test(db)) throw new Error(`Refusing to reset database "${db}".`);

  // The evidence access log can't be emptied (append-only trigger); tests tell rows apart by actor.
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'EvidenceAccessLog')`;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(", ");
  if (list) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);

  const passwordHash = await bcrypt.hash(E2E_PASSWORD, 4);
  const users = Object.fromEntries(
    await Promise.all(
      Object.entries(USERS).map(async ([key, u]) => [
        key,
        await prisma.user.create({ data: { ...u, passwordHash, emailVerified: new Date() } }),
      ])
    )
  ) as Record<keyof typeof USERS, { id: string }>;

  await prisma.globalModerator.create({ data: { userId: users.admin.id, permissions: {} } });
  // Global moderators need an authenticator app (#348); this browser is remembered for it.
  await prisma.twoFactorMethod.create({
    data: { userId: users.admin.id, type: "TOTP", secretEncrypted: encryptSecret(ADMIN_TOTP_SECRET), confirmedAt: new Date() },
  });
  await prisma.user.update({ where: { id: users.admin.id }, data: { twoFactorEnabledAt: new Date() } });
  await prisma.trustedDevice.create({
    data: {
      userId: users.admin.id,
      tokenHash: hashToken(ADMIN_TRUSTED_DEVICE_TOKEN),
      sessionVersion: 0,
      client: "WEB",
      label: "Playwright",
      expiresAt: new Date(Date.now() + 30 * 24 * 3600_000),
    },
  });
  await prisma.user.create({
    data: { ...PROVISIONED, passwordHash, emailVerified: new Date(), mustSetPassword: true },
  });
  await prisma.user.create({
    data: { ...RENAME_REQUIRED, passwordHash, emailVerified: new Date(), mustChooseUsername: true },
  });

  // Two-factor authentication (#349).
  const account = { passwordHash, emailVerified: new Date() };
  await prisma.user.create({ data: { ...TWO_FACTOR_NEW, ...account } });
  await prisma.user.create({
    data: {
      ...TWO_FACTOR_EMAIL,
      ...account,
      twoFactorEnabledAt: new Date(),
      twoFactorMethods: { create: { type: "EMAIL", confirmedAt: new Date() } },
    },
  });
  const withApp = () => ({
    twoFactorEnabledAt: new Date(),
    twoFactorMethods: { create: { type: "TOTP" as const, secretEncrypted: encryptSecret(ADMIN_TOTP_SECRET), confirmedAt: new Date() } },
  });
  await prisma.user.create({ data: { ...TWO_FACTOR_LOCKED_OUT, ...account, ...withApp() } });
  const recovery = await prisma.user.create({ data: { ...TWO_FACTOR_RECOVERY, ...account, ...withApp() } });
  await prisma.recoveryCode.createMany({
    data: TWO_FACTOR_RECOVERY_CODES.map((code) => ({
      userId: recovery.id,
      codeHash: codeHash(recovery.id, "recovery", code.replace("-", "")),
    })),
  });
  const moderator = await prisma.user.create({ data: { ...MODERATOR_WITHOUT_2FA, ...account } });
  await prisma.globalModerator.create({ data: { userId: moderator.id, permissions: {} } });

  const created = await createCommunity(users.owner.id, { ...COMMUNITY, isNsfw: false });
  if (!created.ok) throw new Error(created.error);
  const community = await prisma.community.findUniqueOrThrow({ where: { name: COMMUNITY.name } });
  await prisma.communityMember.create({ data: { userId: users.member.id, communityId: community.id } });

  const post = await createPost(users.owner.id, { ...WELCOME_POST, communityId: community.id });
  if (!post.ok) throw new Error(post.error);

  // A processed photo, as the media worker leaves it.
  const photoPost = await createPost(users.owner.id, { title: PHOTO_POST.title, body: PHOTO_POST.body, communityId: community.id });
  if (!photoPost.ok) throw new Error(photoPost.error);
  await prisma.media.create({
    data: {
      userId: users.owner.id,
      postId: photoPost.data.postId,
      type: "IMAGE",
      purpose: "POST_IMAGE",
      status: "READY",
      sourceKey: "e2e/photo-source",
      declaredMime: "image/webp",
      declaredSize: 1,
      width: 800,
      height: 600,
      altText: PHOTO_POST.alt,
      variants: { lg: { key: "e2e/photo-lg.webp", width: 800, height: 600, bytes: 1, mime: "image/webp" } },
      processedAt: new Date(),
      attachedAt: new Date(),
    },
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

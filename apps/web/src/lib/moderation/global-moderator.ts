import { prisma } from "@/lib/prisma";

/**
 * The global moderator rule for two-factor authentication (#348), kept apart
 * from lib/services/two-factor.ts so the permission checks (and the posts
 * code behind them) load only Prisma, never the rate limiter's Redis client.
 */

/** 2FA is on with a confirmed authenticator app. Email codes alone don't count. */
export async function hasAuthenticatorApp(userId: string): Promise<boolean> {
  const row = await prisma.user.findFirst({
    where: { id: userId, twoFactorEnabledAt: { not: null }, twoFactorMethods: { some: { type: "TOTP", confirmedAt: { not: null } } } },
    select: { id: true },
  });
  return row !== null;
}

/** A global moderator with an authenticator app: what isGlobalModerator() checks (services/moderation.ts). */
export async function canUseGlobalModeratorTools(userId: string): Promise<boolean> {
  const mod = await prisma.globalModerator.findUnique({ where: { userId }, select: { userId: true } });
  return mod !== null && (await hasAuthenticatorApp(userId));
}

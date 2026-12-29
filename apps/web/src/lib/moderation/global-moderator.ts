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

/** Has the role, with or without an authenticator app. For menus and prompts, never for access to a tool. */
export async function hasGlobalModeratorRole(userId: string): Promise<boolean> {
  return (await prisma.globalModerator.findUnique({ where: { userId }, select: { userId: true } })) !== null;
}

/** A global moderator with an authenticator app: what isGlobalModerator() checks (services/moderation.ts). */
export async function canUseGlobalModeratorTools(userId: string): Promise<boolean> {
  return (await hasGlobalModeratorRole(userId)) && (await hasAuthenticatorApp(userId));
}

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasAuthenticatorApp } from "@/lib/moderation/global-moderator";
import { prisma } from "@/lib/prisma";

/**
 * For the pages under /moderation: only global moderators stay. `ready` is
 * false when they still need an authenticator app (#348); the page then shows
 * TwoFactorPrompt and loads nothing. The services check again themselves.
 */
export async function globalModeratorPage(): Promise<{ userId: string; ready: boolean }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");
  const mod = await prisma.globalModerator.findUnique({ where: { userId }, select: { userId: true } });
  if (!mod) redirect("/");
  return { userId, ready: await hasAuthenticatorApp(userId) };
}

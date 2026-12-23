import { prisma } from "@/lib/prisma";

/**
 * Ids of the live and deleted accounts with exactly this username or email.
 * The columns are citext, so case is ignored. More than one id is possible:
 * a deleted account's email can belong to a newer account.
 */
export async function accountIds(field: "username" | "email", value: string): Promise<string[]> {
  const where = { [field]: value };
  const [live, deleted] = await Promise.all([
    prisma.user.findMany({ where, select: { id: true } }),
    prisma.deletedAccount.findMany({ where, select: { id: true } }),
  ]);
  return [...new Set([...live, ...deleted].map((a) => a.id))];
}

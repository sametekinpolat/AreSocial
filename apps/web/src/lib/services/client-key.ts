import { isDeepStrictEqual } from "node:util";
import { fail, type ServiceResult } from "@/lib/services/result";

/**
 * Creates something at most once per key (#369), so trying again after a lost
 * answer is safe. `saved` looks for what an earlier try with the key left and
 * runs first: the limits and checks in `create` can refuse a repeat of
 * something that already exists. Two tries at the same moment are settled by
 * the unique `clientKey` column: the second one fails, and finds the first.
 */
export async function createOnce<T>(
  clientKey: string | undefined,
  saved: (clientKey: string) => Promise<ServiceResult<T> | null>,
  create: () => Promise<ServiceResult<T>>
): Promise<ServiceResult<T>> {
  if (!clientKey) return create();
  const before = await saved(clientKey);
  if (before) return before;
  const result = await create();
  if (result.ok) return result;
  // The other try may have been saved while this one was being checked or written.
  return (await saved(clientKey).catch(() => null)) ?? result;
}

/** A key that already belongs to something else. Our own apps never do this. */
export const keyInUse = () => fail("CONFLICT", "That request was already used for something else.");

/** What an earlier try saved is gone: trying again doesn't bring it back. */
export const removedSince = (what: "post" | "comment" | "event") =>
  fail("CONFLICT", `Your first try was already posted, but the ${what} was removed since.`);

/** Whether a stored JSON column still has this value. Postgres keeps no key order. */
export const sameJson = (stored: unknown, value: unknown) =>
  isDeepStrictEqual(stored ?? null, JSON.parse(JSON.stringify(value ?? null)));

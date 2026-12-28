import type { Page } from "@aresocial/shared/api";
import type { ServiceResult } from "@aresocial/shared/result";

/** When the server read an item, in its own time (ms), to compare with your later votes, saves and RSVPs (#379). */
export type Dated = { asOf: number };

export const dated = <T extends object>(items: T[], asOf: number): (T & Dated)[] => items.map((item) => ({ ...item, asOf }));

/** Reads something and says when: the time from before the read, so a vote stored meanwhile counts as newer. */
export async function readDated<T>(load: () => Promise<T>): Promise<{ value: T } & Dated> {
  const asOf = Date.now();
  return { value: await load(), asOf };
}

/** Loads a page and dates its items. */
export async function datedPage<T extends object>(load: () => Promise<ServiceResult<Page<T>>>): Promise<ServiceResult<Page<T & Dated>>> {
  const { value: result, asOf } = await readDated(load);
  return result.ok ? { ...result, data: { ...result.data, items: dated(result.data.items, asOf) } } : result;
}

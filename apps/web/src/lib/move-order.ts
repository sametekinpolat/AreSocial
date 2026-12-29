/** `ids` with two places swapped; `null` if either is outside the list. */
export function swapped(ids: string[], from: number, to: number): string[] | null {
  if (!(from in ids) || !(to in ids)) return null;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** `items` in the order of `ids`. Items `ids` doesn't know come last, so none is ever hidden. */
export function inOrder<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const place = new Map(ids.map((id, index) => [id, index]));
  const placeOf = (item: T) => place.get(item.id) ?? ids.length;
  return [...items].sort((a, b) => placeOf(a) - placeOf(b));
}

import { z } from "zod";
import { API_LIMITS } from "@aresocial/shared/validations/api";

/**
 * Cursors for infinite scroll (#161). A cursor is the sort key and id of the
 * last item of a batch, so the next batch starts right after it ("keyset"
 * pagination): posts added meanwhile never shift what comes next, unlike
 * offsets. Encoded as base64url JSON, and opaque to clients.
 *
 * `scope` names the list and its sort, so a cursor from one list can't be
 * replayed against another. The whole cursor has to fit `API_LIMITS.cursorMax`
 * (#359); a new list goes into the length test in tests/unit/pagination.test.ts.
 */
export type Cursor = { scope: string; value: string | number; id: string };

/** A date as `toISOString` writes it, from 1970 on: Postgres can't store every date JavaScript can. */
const dateValue = z.iso
  .datetime({ precision: 3 })
  .transform((v) => new Date(v))
  .refine((at) => at.getTime() >= 0);

/** What a list can be ordered by, and how its cursors carry it. */
const CURSOR_VALUES = {
  date: dateValue,
  /** Fits a database `Int`. */
  count: z.int32(),
  /** `score|date`, for Best comments. */
  "score-date": z
    .string()
    .transform((v) => v.split("|"))
    .pipe(z.tuple([z.string().regex(/^-?\d+$/).transform(Number).pipe(z.int32()), dateValue]))
    .transform(([score, at]) => ({ score, at })),
};

export type CursorKind = keyof typeof CURSOR_VALUES;
export type DecodedCursor<K extends CursorKind> = { value: z.output<(typeof CURSOR_VALUES)[K]>; id: string };

const CursorSchema = z.object({ s: z.string(), v: z.unknown(), id: z.uuid() });

export function encodeCursor({ scope, value, id }: Cursor): string {
  return Buffer.from(JSON.stringify({ s: scope, v: value, id })).toString("base64url");
}

/**
 * The cursor with its value checked and parsed as `kind`, `null` for the
 * first batch (no cursor given), or `"invalid"` when it is malformed, belongs
 * to another list or has a value this list can't be ordered by.
 */
export function decodeCursor<K extends CursorKind>(
  raw: string | null | undefined,
  scope: string,
  kind: K
): DecodedCursor<K> | null | "invalid" {
  if (!raw) return null;
  if (raw.length > API_LIMITS.cursorMax) return "invalid";
  try {
    const parsed = CursorSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    if (!parsed.success || parsed.data.s !== scope) return "invalid";
    const value = CURSOR_VALUES[kind].safeParse(parsed.data.v);
    if (!value.success) return "invalid";
    return { value: value.data as DecodedCursor<K>["value"], id: parsed.data.id };
  } catch {
    return "invalid";
  }
}

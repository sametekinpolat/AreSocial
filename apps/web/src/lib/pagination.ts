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
 * (#359).
 */
export type Cursor = { scope: string; value: string | number; id: string };

const CursorSchema = z.object({
  s: z.string(),
  v: z.union([z.string().max(64), z.number().int()]),
  id: z.uuid(),
});

export function encodeCursor({ scope, value, id }: Cursor): string {
  return Buffer.from(JSON.stringify({ s: scope, v: value, id })).toString("base64url");
}

/**
 * The cursor, `null` for the first batch (no cursor given), or `"invalid"`
 * when it is malformed or belongs to another list.
 */
export function decodeCursor(raw: string | null | undefined, scope: string): Cursor | null | "invalid" {
  if (!raw) return null;
  if (raw.length > API_LIMITS.cursorMax) return "invalid";
  try {
    const parsed = CursorSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    if (!parsed.success || parsed.data.s !== scope) return "invalid";
    return { scope, value: parsed.data.v, id: parsed.data.id };
  } catch {
    return "invalid";
  }
}

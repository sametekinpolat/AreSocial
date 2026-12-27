import type { ApiError, ApiErrorCode } from "@aresocial/shared/api";
import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";
import { RETRY_AFTER } from "@/lib/unavailable";

/**
 * Responses for `/api/v1` route handlers (#160). #161 builds the `withApi`
 * wrapper on these. Errors are `{ error: { code, message } }`.
 */

export type ApiResult<T> = { ok: true; data: T } | { ok: false; code: ApiErrorCode; error: string };

export const apiOk = <T>(data: T): ApiResult<T> => ({ ok: true, data });
export const apiFail = (code: ApiErrorCode, error: string): ApiResult<never> => ({ ok: false, code, error });

export const API_STATUS: Record<ApiErrorCode, number> = {
  INVALID: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  HIDDEN_BY_USER: 403,
  EMAIL_NOT_VERIFIED: 403,
  ONBOARDING_REQUIRED: 403,
  ACCOUNT_DELETION_PENDING: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UPDATE_REQUIRED: 426,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  UNAVAILABLE: 503,
};

/** Responses carry tokens and account data: never cache them anywhere. */
const NO_STORE = { "Cache-Control": "no-store" };

export function respond<T>(result: ApiResult<T>, okStatus = 200): Response {
  if (result.ok) {
    if (okStatus === 204) return new Response(null, { status: 204, headers: NO_STORE });
    return Response.json(result.data, { status: okStatus, headers: NO_STORE });
  }
  const body: ApiError = { error: { code: result.code, message: result.error } };
  const headers: Record<string, string> = { ...NO_STORE };
  if (result.code === "UNAUTHORIZED") headers["WWW-Authenticate"] = 'Bearer realm="aresocial"';
  // Not for the other UNAVAILABLE answers, e.g. uploads that are switched off.
  if (result.error === UNAVAILABLE_MESSAGE) Object.assign(headers, RETRY_AFTER);
  return Response.json(body, { status: API_STATUS[result.code], headers });
}

/**
 * Request bodies are small JSON objects; anything bigger or not JSON is
 * refused. Routes that take more (posts: rich text with links) pass their
 * own limit to `withApi` (#211).
 */
export const MAX_BODY_BYTES = 16 * 1024;

/**
 * Creating or editing a post (#211): `POST_LIMITS.bodyMax` counts plain
 * text, but the rich-text JSON also carries structure and link addresses,
 * so a valid post can be far bigger than 16 KB on the wire.
 */
export const POST_BODY_LIMIT = {
  maxBodyBytes: 128 * 1024,
  tooLargeMessage: "Your post is too long. Shorten it or remove some links or formatting.",
} as const;

export type JsonBody = { ok: true; json: unknown } | { ok: false; reason: "too-large" | "invalid" };

/**
 * Reads a JSON body of at most `maxBytes` bytes (#211). It stops reading as
 * soon as the limit is passed, so a body sent without `Content-Length`
 * (chunked) can't make the server buffer more than the limit, and it counts
 * bytes, not UTF-16 code units.
 */
export async function readJsonBody(request: Request, maxBytes = MAX_BODY_BYTES): Promise<JsonBody> {
  const declared = request.headers.get("content-length");
  if (declared !== null && Number(declared) > maxBytes) return { ok: false, reason: "too-large" };
  if (!request.body) return { ok: false, reason: "invalid" };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, reason: "too-large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: "invalid" };
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, json: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}

/** The JSON body, or `undefined` if it is missing, too big or not JSON. */
export async function readJson(request: Request, maxBytes = MAX_BODY_BYTES): Promise<unknown> {
  const body = await readJsonBody(request, maxBytes);
  return body.ok ? body.json : undefined;
}

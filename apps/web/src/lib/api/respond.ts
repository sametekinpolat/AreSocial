import type { ApiError, ApiErrorCode } from "@aresocial/shared/api";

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
  EMAIL_NOT_VERIFIED: 403,
  ONBOARDING_REQUIRED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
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
  return Response.json(body, { status: API_STATUS[result.code], headers });
}

/** Request bodies are small JSON objects; anything bigger or not JSON is refused. */
const MAX_BODY_BYTES = 16 * 1024;

export async function readJson(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return undefined;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return undefined;
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

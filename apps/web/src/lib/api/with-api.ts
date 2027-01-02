import type { z } from "zod";
import type { ApiErrorCode } from "@aresocial/shared/api";
import { APP_BUILD_HEADER, parseBuild, UPDATE_REQUIRED_MESSAGE } from "@aresocial/shared/app-builds";
import { apiFail, MAX_BODY_BYTES, readJsonBody, respond, type ApiResult } from "@/lib/api/respond";
import { buildRefused } from "@/lib/app-builds";
import { limitAction } from "@/lib/action-limits";
import { originFromHeaders, runWithOrigin } from "@/lib/origin";
import { reportError } from "@/lib/report-error";
import { isUnavailable } from "@/lib/unavailable";
import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";
import { apiRateLimit, checkNetworkRateLimit, checkRateLimit, guestApiRateLimit, type ActionLimit } from "@/lib/rate-limit";
import { ipFromHeaders } from "@/lib/request-ip";
import { authenticateBearer, type MobileAuth } from "@/lib/services/mobile-auth";

/**
 * The one wrapper every `/api/v1` route uses (#161). It does what each
 * endpoint needs, in this order:
 *
 * 0. The app build (#432): one below the minimum is refused, unless the route
 *    allows it (`anyBuild`).
 * 1. Authentication. `required`: a valid access token, or 401. `optional`:
 *    guests are welcome, but a token that is sent must be valid. A bad or
 *    expired one is a 401, never a silent signed-out view. `none`: no token
 *    is read (the sign-in routes).
 * 2. The onboarding check: signed-in accounts must finish onboarding first,
 *    unless the route allows it (`allowIncompleteOnboarding`). Accounts
 *    waiting for deletion only reach routes with `allowPendingDeletion`.
 * 3. The general rate limit: per user when signed in, per IP otherwise,
 *    then the route's own per-user limit (`limit`, #200) for signed-in users.
 * 4. Validation of path params, query and body with shared Zod schemas.
 * 5. The handler. It returns a `ServiceResult` or `ApiResult`, which becomes
 *    the JSON response; failure codes map to HTTP statuses (`API_STATUS`).
 *    A successful result whose data is a `Response` (the event stream) is
 *    sent as it is.
 *    Anything it throws is logged, reported (#453) and answered with a plain 500, or a 503
 *    that says to try again when the database can't answer (#388).
 */

export type AuthMode = "required" | "optional" | "none";

type Viewer<A extends AuthMode> = A extends "required" ? MobileAuth : A extends "optional" ? MobileAuth | null : null;

type Schema<T> = z.ZodType<T>;

export type ApiOptions<A extends AuthMode, P, Q, B> = {
  auth: A;
  /** Works for app builds that are too old (#432): `/config` and signing out. */
  anyBuild?: boolean;
  allowIncompleteOnboarding?: boolean;
  /** Works while the account waits for deletion (#144): `GET /me`, cancelling, signing out. */
  allowPendingDeletion?: boolean;
  params?: Schema<P>;
  query?: Schema<Q>;
  body?: Schema<B>;
  /** A per-user action limit (#200), shared with the web's server actions. */
  limit?: ActionLimit;
  /**
   * Largest body accepted, in bytes. Default `MAX_BODY_BYTES` (16 KB); a
   * bigger body is refused with `tooLargeMessage` (#211).
   */
  maxBodyBytes?: number;
  /** Shown when the body is over `maxBodyBytes`. */
  tooLargeMessage?: string;
  /** Status of a successful response; 204 sends no body. Default 200. */
  okStatus?: number;
};

export type ApiContext<A extends AuthMode, P, Q, B> = {
  request: Request;
  viewer: Viewer<A>;
  /** The signed-in user's id, or `null` for guests. */
  viewerId: A extends "required" ? string : string | null;
  params: P;
  query: Q;
  body: B;
  ip: string;
  /** The app's build number, or null when it sent none (#432). */
  appBuild: number | null;
};

/** What a handler may return: a service's result or an API result. */
type HandlerResult<T> = { ok: true; data: T } | { ok: false; code: ApiErrorCode; error: string };

type RouteContext = { params: Promise<Record<string, string | string[] | undefined>> };

const INVALID_INPUT = "Some of the details sent are not valid.";

function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message || INVALID_INPUT;
}

/** Query strings become a plain object; a repeated key keeps its last value. */
function queryObject(request: Request) {
  return Object.fromEntries(new URL(request.url).searchParams.entries());
}

const decoded = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

/** The route without its values, such as /api/v1/posts/[id]. Undefined when one of them isn't found in it. */
export function routePattern(pathname: string, params: Record<string, string | string[] | undefined> = {}): string | undefined {
  let pattern = pathname.split("/").map(decoded);
  for (const [name, value] of Object.entries(params)) {
    for (const part of [value ?? []].flat().map(decoded)) {
      if (!pattern.includes(part)) return undefined;
      pattern = pattern.map((segment) => (segment === part ? `[${name}]` : segment));
    }
  }
  return pattern.join("/");
}

async function run<A extends AuthMode, P, Q, B, T>(
  options: ApiOptions<A, P, Q, B>,
  handler: (ctx: ApiContext<A, P, Q, B>) => Promise<HandlerResult<T>>,
  request: Request,
  context: RouteContext | undefined
): Promise<ApiResult<T>> {
  // 0. The build, before anything that costs work: a broken one may ask all the time.
  if (!options.anyBuild && buildRefused(request.headers)) return apiFail("UPDATE_REQUIRED", UPDATE_REQUIRED_MESSAGE);

  const ip = ipFromHeaders(request.headers);

  // 1–2. Authentication and onboarding.
  let viewer: MobileAuth | null = null;
  const sentToken = request.headers.has("authorization");
  if (options.auth === "required" || (options.auth === "optional" && sentToken)) {
    const auth = await authenticateBearer(request, {
      allowIncompleteOnboarding: options.allowIncompleteOnboarding,
      allowPendingDeletion: options.allowPendingDeletion,
    });
    if (!auth.ok) return auth;
    viewer = auth.data;
  }

  // 3. General rate limit.
  const limit = viewer ? await checkRateLimit(apiRateLimit, `user:${viewer.userId}`) : await checkNetworkRateLimit(guestApiRateLimit, ip);
  if (!limit.success) return apiFail("RATE_LIMITED", "Too many requests. Please slow down and try again in a minute.");
  if (options.limit && viewer) {
    const refused = await limitAction(options.limit, viewer.userId);
    if (refused) return refused;
  }

  // 4. Input.
  let params = undefined as P;
  if (options.params) {
    const parsed = options.params.safeParse(context ? await context.params : {});
    if (!parsed.success) return apiFail("NOT_FOUND", "That page doesn't exist.");
    params = parsed.data;
  }
  let query = undefined as Q;
  if (options.query) {
    const parsed = options.query.safeParse(queryObject(request));
    if (!parsed.success) return apiFail("INVALID", firstIssue(parsed.error));
    query = parsed.data;
  }
  let body = undefined as B;
  if (options.body) {
    const read = await readJsonBody(request, options.maxBodyBytes ?? MAX_BODY_BYTES);
    if (!read.ok) {
      return read.reason === "too-large"
        ? apiFail("INVALID", options.tooLargeMessage ?? "The request is too large.")
        : apiFail("INVALID", "The request body must be a JSON object.");
    }
    const parsed = options.body.safeParse(read.json);
    if (!parsed.success) return apiFail("INVALID", firstIssue(parsed.error));
    body = parsed.data;
  }

  // 5. The handler, with the request's origin for ContentOrigin rows (#267).
  const origin = originFromHeaders(request.headers, "MOBILE", { mobileSessionId: viewer?.sessionId });
  const result = await runWithOrigin(origin, () => handler({
    request,
    viewer: viewer as Viewer<A>,
    viewerId: (viewer?.userId ?? null) as ApiContext<A, P, Q, B>["viewerId"],
    params,
    query,
    body,
    ip,
    appBuild: parseBuild(request.headers.get(APP_BUILD_HEADER)),
  }));
  return result.ok ? { ok: true, data: result.data } : { ok: false, code: result.code, error: result.error };
}

export function withApi<A extends AuthMode, T, P = undefined, Q = undefined, B = undefined>(
  options: ApiOptions<A, P, Q, B>,
  handler: (ctx: ApiContext<A, P, Q, B>) => Promise<HandlerResult<T>>
) {
  return async (request: Request, context?: RouteContext): Promise<Response> => {
    try {
      const result = await run(options, handler, request, context);
      // A handler that streams (#59) answers with its own Response.
      if (result.ok && result.data instanceof Response) return result.data;
      return respond(result, options.okStatus);
    } catch (error) {
      const { pathname } = new URL(request.url);
      reportError("api", error, {
        log: `[api] ${request.method} ${pathname} failed:`,
        route: routePattern(pathname, await context?.params.catch(() => undefined)),
      });
      if (isUnavailable(error)) return respond(apiFail("UNAVAILABLE", UNAVAILABLE_MESSAGE));
      return respond(apiFail("INTERNAL", "Something went wrong on our side. Please try again."));
    }
  };
}

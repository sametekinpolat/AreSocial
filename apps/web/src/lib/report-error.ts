import { buildInfo } from "@/lib/build-info";

/**
 * Tells the team about errors nobody expected (#453): logs them, and sends a
 * small report to the error tracker in ERROR_TRACKER_DSN (Sentry, or anything
 * that takes its format). Empty: only logged.
 *
 * A report can leave the country, so it holds only what is listed in
 * `report` below. Never the error's message: it can quote an email address, a
 * link with a token or a whole database row. The log has it.
 *
 * Without Sentry's package, which collects requests and more by itself.
 * For the server only: don't import it from code the browser loads.
 */

export type ReportContext = {
  /** The line for the log, when it says more than the label. False: it is logged elsewhere. */
  log?: string | false;
  /** A route's pattern, such as /api/v1/posts/[id]. Never the address itself. */
  route?: string;
  /** The worker's job. */
  job?: string;
};

type Frame = { filename: string; function?: string; lineno: number; colno: number; in_app: boolean };
type Sent = { seen: WeakSet<object>; kinds: Map<string, number>; pausedUntil: number };

const MINUTE = 60_000;
/** An outage fails every request: one report a minute for each kind of error, and this many in all. */
const MAX_PER_MINUTE = 30;
const TIMEOUT_MS = 5_000;
const MAX_CAUSES = 3;
const MAX_FRAMES = 50;

/** One per process: Next.js can load this module more than once. */
const KEY = Symbol.for("aresocial.error-reports");
const sent = ((globalThis as Record<symbol, unknown>)[KEY] ??= { seen: new WeakSet(), kinds: new Map(), pausedUntil: 0 }) as Sent;

/**
 * Logs `error` and reports it. Returns at once and never throws. `label` says
 * what failed and is sent: a fixed text, never with an id or a name in it.
 * An error that is passed on and arrives here again is reported once.
 */
export function reportError(label: string, error: unknown, { log, route, job }: ReportContext = {}): void {
  if (log !== false) console.error(log ?? `${label} failed`, error);
  try {
    const target = endpoint(process.env.ERROR_TRACKER_DSN);
    if (!target) return;
    const chain = causes(error);
    const objects = chain.filter((e): e is object => typeof e === "object" && e !== null);
    const known = objects.some((e) => sent.seen.has(e));
    for (const e of objects) sent.seen.add(e);
    if (known) return;

    const event = report(chain, { label, route, job });
    if (!allowed(event.fingerprint.join("\n"))) return;
    void send(target, event);
  } catch (failure) {
    console.warn("An error couldn't be reported:", nameOf(failure));
  }
}

/** Everything that leaves the server, apart from the time and a random id. */
function report(chain: unknown[], { label, route, job }: { label: string; route?: string; job?: string }) {
  const { version, commit } = buildInfo();
  const code = chain.map(codeOf).find(Boolean);
  const tags = {
    label: only(label, /^[\w .:-]{1,80}$/) ?? "unknown",
    code,
    route: only(route, /^\/[\w\-./()[\]@]{0,200}$/),
    job: only(job, /^[\w-]{1,60}$/),
    commit: only(commit, /^[\w.-]{1,64}$/),
  };
  return {
    event_id: crypto.randomUUID().replaceAll("-", ""),
    timestamp: Date.now() / 1000,
    platform: "node",
    level: "error",
    release: only(version, /^[\w.+-]{1,64}$/),
    tags,
    // Groups by what failed: built file names change with every version.
    fingerprint: [tags.label, tags.route ?? "", tags.job ?? "", ...chain.map((e) => `${nameOf(e)} ${codeOf(e) ?? ""}`)],
    // The first cause comes first, as the format asks.
    exception: {
      values: chain
        .map((e) => ({ type: nameOf(e), value: [tags.label, codeOf(e)].filter(Boolean).join(" "), stacktrace: stackOf(e) }))
        .reverse(),
    },
  };
}

const only = (value: unknown, pattern: RegExp) => (typeof value === "string" && pattern.test(value) ? value : undefined);

function causes(error: unknown): unknown[] {
  const chain = [error];
  while (chain.length <= MAX_CAUSES) {
    const cause = (chain[chain.length - 1] as { cause?: unknown } | null | undefined)?.cause;
    if (!(cause instanceof Error) || chain.includes(cause)) break;
    chain.push(cause);
  }
  return chain;
}

function nameOf(error: unknown): string {
  if (!(error instanceof Error)) return typeof error;
  const name = error.name === "Error" ? error.constructor.name : error.name;
  return only(name, /^[A-Z][A-Za-z0-9]{0,60}$/) ?? "Error";
}

/** Such as P2002, 23505, ECONNREFUSED or a mail server's 550. */
function codeOf(error: unknown): string | undefined {
  const { code, responseCode } = (error ?? {}) as { code?: unknown; responseCode?: unknown };
  return [code, responseCode].map((c) => only(String(c ?? ""), /^(\d{3}|[0-9A-Z]{5}|[A-Z][A-Z0-9_]{2,40})$/)).find(Boolean);
}

/** The stack's files, functions and lines. Its first lines repeat the message, so they are cut off. */
function stackOf(error: unknown): { frames: Frame[] } | undefined {
  if (!(error instanceof Error) || typeof error.stack !== "string") return undefined;
  const at = error.message ? error.stack.indexOf(error.message) : -1;
  const lines = (at < 0 ? error.stack : error.stack.slice(at + error.message.length)).split("\n");
  const first = lines.findLastIndex((line) => !/^\s+at /.test(line)) + 1;
  const frames = lines.slice(first).flatMap((line) => frameOf(line) ?? []).slice(0, MAX_FRAMES);
  return frames.length ? { frames: frames.reverse() } : undefined;
}

function frameOf(line: string): Frame | undefined {
  const match = line.match(/^\s+at (?:(.+) \()?(?:async )?(.+?)(?:\?[^:]*)?:(\d+):(\d+)\)?$/);
  if (!match) return undefined;
  const filename = only(fileOf(match[2]), /^[\w@.+/()[\]~%$:-]{1,300}$/);
  if (!filename) return undefined;
  return {
    filename,
    function: only(match[1], /^(async )?(new )?[\w$.<>#]{1,120}( \[as [\w$.]{1,60}\])?$/),
    lineno: Number(match[3]),
    colno: Number(match[4]),
    in_app: !/^(node:|node_modules\/)/.test(filename),
  };
}

/** Within the project, so nothing about the server's folders is sent. */
function fileOf(path: string): string | undefined {
  if (path.startsWith("node:")) return path;
  const file = withSlashes(path.replace(/^file:\/\/(\/(?=[A-Za-z]:\/))?/, ""));
  const dependency = file.lastIndexOf("/node_modules/");
  if (dependency >= 0) return file.slice(dependency + 1);
  const app = withSlashes(process.cwd());
  if (file.startsWith(`${app}/`)) return file.slice(app.length + 1);
  const shared = file.indexOf("/packages/shared/");
  return shared >= 0 ? file.slice(shared + 1) : undefined;
}

/** Windows paths as the rest of this file reads them: C:/app/x.ts. Its drive letter comes in both cases. Others stay as they are. */
const withSlashes = (path: string) =>
  /^[a-z]:[\\/]/i.test(path) ? path[0].toUpperCase() + path.slice(1).replaceAll("\\", "/") : path;

function allowed(kind: string, now = Date.now()): boolean {
  if (now < sent.pausedUntil) return false;
  for (const [key, at] of sent.kinds) if (now - at >= MINUTE) sent.kinds.delete(key);
  if (sent.kinds.has(kind) || sent.kinds.size >= MAX_PER_MINUTE) return false;
  sent.kinds.set(kind, now);
  return true;
}

/** https://<key>@<host>/<project>, as the tracker shows it. */
function endpoint(dsn: string | undefined): string | null {
  if (!dsn?.trim()) return null;
  const url = URL.canParse(dsn.trim()) ? new URL(dsn.trim()) : null;
  const [, path, project] = url?.pathname.match(/^(.*)\/(\d+)\/?$/) ?? [];
  if (!url || !/^https?:$/.test(url.protocol) || !url.username || !project) {
    // Not the value: it holds the key.
    console.warn("ERROR_TRACKER_DSN isn't a valid address, so errors are only logged.");
    return null;
  }
  const auth = new URLSearchParams({ sentry_version: "7", sentry_key: url.username, sentry_client: "aresocial/1" });
  return `${url.origin}${path}/api/${project}/envelope/?${auth}`;
}

async function send(target: string, event: ReturnType<typeof report>): Promise<void> {
  try {
    const response = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body: [{ event_id: event.event_id, sent_at: new Date().toISOString() }, { type: "event" }, event].map((part) => JSON.stringify(part)).join("\n"),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
      redirect: "error",
    });
    if (response.status === 429) {
      sent.pausedUntil = Date.now() + (Number(response.headers.get("retry-after")) * 1000 || MINUTE);
    }
    if (!response.ok) console.warn(`An error couldn't be reported: the tracker answered ${response.status}`);
    await response.body?.cancel();
  } catch (failure) {
    console.warn("An error couldn't be reported:", nameOf(failure));
  }
}

/** For tests. */
export function __resetReportsForTests(): void {
  sent.seen = new WeakSet();
  sent.kinds.clear();
  sent.pausedUntil = 0;
}

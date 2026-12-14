import https from "node:https";
import type { ClientRequest, IncomingMessage, RequestOptions } from "node:http";

/**
 * The fetch Auth.js uses for GitHub sign-in (`[customFetch]` on the
 * provider, and nowhere else: #210). It forces IPv4, for networks where
 * github.com resolves to an IPv6 address that doesn't answer.
 *
 * It is not a general fetch: GitHub's OAuth answers are small JSON, so the
 * body is capped, at most a few redirects are followed, and only https.
 */

export const GITHUB_FETCH_MAX_BYTES = 1024 * 1024;
export const GITHUB_FETCH_MAX_REDIRECTS = 3;
const TIMEOUT_MS = 20_000;

type RequestFn = (options: RequestOptions, onResponse: (res: IncomingMessage) => void) => ClientRequest;

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

/** Builds the fetch; `request` is swappable for tests. */
export function createGithubIPv4Fetch(request: RequestFn = https.request) {
  async function send(url: URL, method: string, headers: Record<string, string>, body?: Buffer): Promise<Response> {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          protocol: url.protocol,
          hostname: url.hostname,
          port: url.port ? Number(url.port) : 443,
          path: `${url.pathname}${url.search}`,
          method,
          headers,
          family: 4,
          timeout: TIMEOUT_MS,
        },
        (res) => {
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("data", (chunk: Buffer | string) => {
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            size += buf.length;
            if (size > GITHUB_FETCH_MAX_BYTES) {
              res.destroy();
              req.destroy();
              reject(new Error("GitHub response too large"));
              return;
            }
            chunks.push(buf);
          });
          res.on("error", reject);
          res.on("end", () => {
            // Keep multi-value headers (set-cookie...) as separate values.
            const out = new Headers();
            for (const [key, value] of Object.entries(res.headers)) {
              if (Array.isArray(value)) value.forEach((v) => out.append(key, v));
              else if (typeof value === "string") out.set(key, value);
            }
            const status = res.statusCode ?? 500;
            const nullBody = status === 204 || status === 304 || method === "HEAD";
            resolve(
              new Response(nullBody ? null : Buffer.concat(chunks), {
                status,
                statusText: res.statusMessage ?? "",
                headers: out,
              })
            );
          });
        }
      );
      req.on("timeout", () => req.destroy(new Error("GitHub request timed out over IPv4")));
      req.on("error", reject);
      if (body) req.write(body);
      req.end();
    });
  }

  return async function githubIPv4Fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const request = new Request(input, init);
    let url = new URL(request.url);
    if (url.protocol !== "https:") throw new Error("GitHub fetch only supports https");

    let method = request.method;
    let body = method === "GET" || method === "HEAD" ? undefined : Buffer.from(await request.arrayBuffer());
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      headers[key] = value;
    });
    if (!headers["user-agent"]) headers["user-agent"] = "next-auth";

    for (let hop = 0; ; hop++) {
      const res = await send(url, method, headers, body);
      const location = res.headers.get("location");
      if (!REDIRECTS.has(res.status) || !location || request.redirect === "manual") return res;
      if (request.redirect === "error") throw new Error("GitHub fetch got a redirect");
      if (hop >= GITHUB_FETCH_MAX_REDIRECTS) throw new Error("Too many redirects from GitHub");

      const nextUrl = new URL(location, url);
      if (nextUrl.protocol !== "https:") throw new Error("GitHub redirected to a non-https URL");
      // Credentials stay with the host they were meant for.
      if (nextUrl.host !== url.host) {
        delete headers.authorization;
        delete headers.cookie;
      }
      // 303, and 301/302 after a POST, continue as a GET without a body.
      if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === "POST")) {
        method = "GET";
        body = undefined;
        delete headers["content-type"];
        delete headers["content-length"];
      }
      url = nextUrl;
    }
  };
}

export const githubIPv4Fetch = createGithubIPv4Fetch();

const GITHUB_API = "https://api.github.com";

/**
 * Auth.js's GitHub provider loads the profile (and, for a private email, the
 * email list) with the global fetch, not `[customFetch]`. This is the same
 * request over githubIPv4Fetch, set as the provider's `userinfo.request`, so
 * no global patch is needed (#210).
 */
export async function githubUserinfoRequest(
  { tokens }: { tokens: { access_token?: string } },
  doFetch: typeof fetch = githubIPv4Fetch
) {
  const headers = { Authorization: `Bearer ${tokens.access_token}`, "User-Agent": "authjs" };
  const res = await doFetch(`${GITHUB_API}/user`, { headers });
  if (!res.ok) throw new Error(`GitHub profile request failed (${res.status})`);
  const profile = (await res.json()) as Record<string, unknown> & { email?: string | null };
  if (!profile.email) {
    const emailsRes = await doFetch(`${GITHUB_API}/user/emails`, { headers });
    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as { email: string; primary?: boolean }[];
      const chosen = emails.find((e) => e.primary) ?? emails[0];
      if (chosen) profile.email = chosen.email;
    }
  }
  return profile;
}

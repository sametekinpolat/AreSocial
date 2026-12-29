import { BlockList, isIP, type LookupFunction } from "node:net";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";
import { pipeline, type Readable } from "node:stream";

/*
 * Fetches a URL that a user gave us, for link previews (#104), without
 * letting it reach anything private (SSRF):
 *
 *  - http(s) only, ports 80/443 only, no credentials in the URL.
 *  - Every address a host resolves to must be public (no loopback, private,
 *    link-local, cloud metadata, CGNAT, multicast, documentation or
 *    IPv4-in-IPv6 tricks). The check runs inside the socket's DNS lookup, so
 *    the address that was checked is the one connected to: a second DNS
 *    answer can't swap in 127.0.0.1 (DNS rebinding).
 *  - Redirects are followed by hand, each hop checked again, at most N.
 *  - One deadline for the whole fetch, a cap on decoded bytes (gzip bombs),
 *    and an allow-list of response types.
 *
 * Runs in the media worker, never in the web app.
 */

export class SafeFetchError extends Error {
  constructor(
    message: string,
    /** "blocked" for addresses or URLs we refuse; the rest are ordinary failures. */
    public readonly kind: "blocked" | "http" | "type" | "size" | "timeout" | "network"
  ) {
    super(message);
    this.name = "SafeFetchError";
  }
}

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // link-local, cloud metadata (169.254.169.254)
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  // IPv4-mapped (::ffff:a.b.c.d) is unwrapped and checked as IPv4 below; a
  // rule for it here would also match every plain IPv4 address in BlockList.
  ["::", 96], // unspecified, loopback, deprecated IPv4-compatible
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48],
  ["100::", 64], // discard
  ["2001::", 32], // Teredo
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4 (embeds an IPv4 address)
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["ff00::", 8], // multicast
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

/** True for an address the open internet could route to us. */
export function isPublicAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, "").split("%")[0];
  const version = isIP(ip);
  if (version === 4) return !blocked.check(ip, "ipv4");
  if (version !== 6) return false;
  const v4 = mappedIpv4(ip);
  if (v4) return isPublicAddress(v4);
  return !blocked.check(ip, "ipv6");
}

/** The IPv4 address inside an IPv4-mapped IPv6 address (dotted or hex form). */
function mappedIpv4(ip: string): string | null {
  let canonical: string;
  try {
    canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1).toLowerCase();
  } catch {
    return null;
  }
  const m = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(canonical);
  if (!m) return null;
  const hi = parseInt(m[1], 16);
  const lo = parseInt(m[2], 16);
  return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
}

export type SafeFetchOptions = {
  /** Allowed response types (`text/html`, `image/*`). */
  accept: readonly string[];
  /** Decoded bytes kept. Past it: an error, or the first bytes with `truncate`. */
  maxBytes: number;
  /** Keep the first `maxBytes` instead of failing (HTML: the head is enough). */
  truncate?: boolean;
  timeoutMs?: number;
  maxRedirects?: number;
  /** Tests only: widen what counts as reachable. */
  isAllowedAddress?: (address: string) => boolean;
  allowedPorts?: readonly number[];
};

export type SafeFetchResult = {
  /** After redirects; relative URLs in the body resolve against it. */
  url: string;
  contentType: string;
  /** `charset` from Content-Type, lowercased, when given. */
  charset: string | null;
  body: Buffer;
  truncated: boolean;
};

const USER_AGENT = "AreSocialBot/1.0 (link previews)";
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const BLOCKED_HOST = /(^|\.)(localhost|local|internal|localdomain|home\.arpa)$/i;

/** Parses and checks a URL before any request. Throws SafeFetchError("blocked"). */
export function checkFetchUrl(raw: string, allowedPorts: readonly number[] = [80, 443]): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SafeFetchError("That link isn't valid.", "blocked");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new SafeFetchError("Only http(s) links are fetched.", "blocked");
  if (url.username || url.password) throw new SafeFetchError("Links with credentials aren't fetched.", "blocked");
  const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
  if (!allowedPorts.includes(port)) throw new SafeFetchError("That port isn't allowed.", "blocked");
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host || BLOCKED_HOST.test(host)) throw new SafeFetchError("That address isn't allowed.", "blocked");
  return url;
}

function typeAllowed(contentType: string, accept: readonly string[]) {
  return accept.some((a) => (a.endsWith("/*") ? contentType.startsWith(a.slice(0, -1)) : contentType === a));
}

/** DNS lookup that refuses any non-public answer (all answers, not just the first). */
function guardedLookup(isAllowed: (address: string) => boolean): LookupFunction {
  return (hostname, options, callback) => {
    dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, "", 0);
      const list = addresses as LookupAddress[];
      if (!list.length || list.some((a) => !isAllowed(a.address))) {
        const err = Object.assign(new SafeFetchError("That address isn't allowed.", "blocked"), { code: "EBLOCKED" });
        return callback(err, "", 0);
      }
      if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

export async function safeFetch(raw: string, options: SafeFetchOptions): Promise<SafeFetchResult> {
  const isAllowed = options.isAllowedAddress ?? isPublicAddress;
  const ports = options.allowedPorts ?? [80, 443];
  const maxRedirects = options.maxRedirects ?? 3;
  const deadline = Date.now() + (options.timeoutMs ?? 5_000);
  let url = checkFetchUrl(raw, ports);

  for (let hop = 0; ; hop++) {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    // A literal IP skips DNS, so it's checked here instead.
    if (isIP(host) && !isAllowed(host)) throw new SafeFetchError("That address isn't allowed.", "blocked");

    const response = await request(url, options, isAllowed, deadline);
    if (REDIRECTS.has(response.status)) {
      response.stream.destroy();
      if (!response.location) throw new SafeFetchError("The site sent a broken redirect.", "http");
      if (hop >= maxRedirects) throw new SafeFetchError("The link redirects too many times.", "http");
      url = checkFetchUrl(new URL(response.location, url).toString(), ports);
      continue;
    }
    if (response.status < 200 || response.status >= 300) {
      response.stream.destroy();
      throw new SafeFetchError(`The site answered ${response.status}.`, "http");
    }
    const [type, ...params] = response.contentType.split(";").map((p) => p.trim().toLowerCase());
    if (!typeAllowed(type, options.accept)) {
      response.stream.destroy();
      throw new SafeFetchError("The link isn't a page we can preview.", "type");
    }
    const charset = params.find((p) => p.startsWith("charset="))?.slice(8).replace(/"/g, "") || null;
    const { body, truncated } = await readCapped(decode(response.stream, response.encoding), options, deadline);
    return { url: url.toString(), contentType: type, charset, body, truncated };
  }
}

type RawResponse = { status: number; location: string | null; contentType: string; encoding: string; stream: Readable };

function request(url: URL, options: SafeFetchOptions, isAllowed: (a: string) => boolean, deadline: number) {
  return new Promise<RawResponse>((resolve, reject) => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return reject(new SafeFetchError("The site took too long.", "timeout"));
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      {
        method: "GET",
        agent: false, // no pooled sockets shared across hosts
        lookup: guardedLookup(isAllowed),
        headers: {
          "user-agent": USER_AGENT,
          accept: options.accept.join(", "),
          "accept-encoding": "gzip, deflate, br",
          "accept-language": "en",
        },
      },
      (res) => {
        clearTimeout(timer);
        resolve({
          status: res.statusCode ?? 0,
          location: typeof res.headers.location === "string" ? res.headers.location : null,
          contentType: res.headers["content-type"] ?? "",
          encoding: (res.headers["content-encoding"] ?? "").toLowerCase(),
          stream: res,
        });
      }
    );
    const timer = setTimeout(() => req.destroy(new SafeFetchError("The site took too long.", "timeout")), remaining);
    req.on("error", (error) => {
      clearTimeout(timer);
      if (error instanceof SafeFetchError) return reject(error);
      const cause = (error as { cause?: unknown }).cause;
      if (cause instanceof SafeFetchError) return reject(cause);
      reject(new SafeFetchError("The site couldn't be reached.", "network"));
    });
    req.end();
  });
}

function decompressor(encoding: string) {
  if (encoding === "gzip" || encoding === "x-gzip") return zlib.createGunzip();
  if (encoding === "deflate") return zlib.createInflate();
  if (encoding === "br") return zlib.createBrotliDecompress();
  return null;
}

/**
 * The response's body, decompressed. `pipeline` rather than `.pipe()`: the
 * response and the decompressor close together, and an error in one reaches
 * the other (#468). `readCapped` reports the errors, so its callback is empty.
 */
function decode(stream: Readable, encoding: string): Readable {
  const unzip = decompressor(encoding);
  return unzip ? pipeline(stream, unzip, () => {}) : stream;
}

function readCapped(stream: Readable, options: SafeFetchOptions, deadline: number) {
  return new Promise<{ body: Buffer; truncated: boolean }>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let done = false;
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      stream.destroy();
      fn();
    };
    const timer = setTimeout(
      () => finish(() => reject(new SafeFetchError("The site took too long.", "timeout"))),
      Math.max(0, deadline - Date.now())
    );
    stream.on("data", (chunk: Buffer) => {
      if (done) return;
      const room = options.maxBytes - size;
      if (chunk.length > room) {
        if (!options.truncate) return finish(() => reject(new SafeFetchError("The file is too large.", "size")));
        chunks.push(chunk.subarray(0, room));
        return finish(() => resolve({ body: Buffer.concat(chunks), truncated: true }));
      }
      chunks.push(chunk);
      size += chunk.length;
    });
    stream.on("end", () => finish(() => resolve({ body: Buffer.concat(chunks), truncated: false })));
    stream.on("error", () => finish(() => reject(new SafeFetchError("The download failed.", "network"))));
  });
}

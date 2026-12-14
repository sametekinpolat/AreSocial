import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import type { ClientRequest, IncomingMessage, RequestOptions } from "node:http";
import { describe, expect, it } from "vitest";
import { createGithubIPv4Fetch, githubUserinfoRequest, GITHUB_FETCH_MAX_BYTES } from "@/lib/github-fetch";

type Reply = { status: number; headers?: Record<string, string | string[]>; body?: string | Buffer };

/** A fake https.request that answers each call with the next reply, and records the calls. */
function fakeTransport(replies: Reply[]) {
  const calls: { options: RequestOptions; body: string }[] = [];
  const request = (options: RequestOptions, onResponse: (res: IncomingMessage) => void) => {
    const req = new EventEmitter() as EventEmitter & { write: (b: Buffer) => void; end: () => void; destroy: () => void };
    const call = { options, body: "" };
    calls.push(call);
    req.write = (b) => {
      call.body += b.toString();
    };
    req.destroy = () => {};
    req.end = () => {
      const reply = replies.shift()!;
      const res = new PassThrough() as unknown as IncomingMessage & PassThrough;
      Object.assign(res, { statusCode: reply.status, statusMessage: "", headers: reply.headers ?? {} });
      onResponse(res);
      if (reply.body) res.write(reply.body);
      res.end();
    };
    return req as unknown as ClientRequest;
  };
  return { request, calls };
}

describe("githubIPv4Fetch (#210)", () => {
  it("forces IPv4 and passes method, headers and body", async () => {
    const t = fakeTransport([{ status: 200, headers: { "content-type": "application/json" }, body: '{"ok":true}' }]);
    const res = await createGithubIPv4Fetch(t.request)("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { accept: "application/json" },
      body: "code=abc",
    });
    expect(await res.json()).toEqual({ ok: true });
    expect(t.calls[0].options).toMatchObject({ family: 4, method: "POST", hostname: "github.com", path: "/login/oauth/access_token" });
    expect(t.calls[0].options.headers).toMatchObject({ accept: "application/json", "user-agent": "next-auth" });
    expect(t.calls[0].body).toBe("code=abc");
  });

  it("keeps multi-value headers separate", async () => {
    const t = fakeTransport([{ status: 200, headers: { "set-cookie": ["a=1; Path=/", "b=2; Path=/"] } }]);
    const res = await createGithubIPv4Fetch(t.request)("https://github.com/x");
    expect(res.headers.getSetCookie()).toEqual(["a=1; Path=/", "b=2; Path=/"]);
  });

  it("refuses a response over the size cap", async () => {
    const t = fakeTransport([{ status: 200, body: Buffer.alloc(GITHUB_FETCH_MAX_BYTES + 1) }]);
    await expect(createGithubIPv4Fetch(t.request)("https://github.com/x")).rejects.toThrow(/too large/);
  });

  it("follows redirects, dropping credentials on another host", async () => {
    const t = fakeTransport([
      { status: 302, headers: { location: "https://api.github.com/next" } },
      { status: 200, body: "done" },
    ]);
    const res = await createGithubIPv4Fetch(t.request)("https://github.com/x", { headers: { authorization: "Bearer t" } });
    expect(await res.text()).toBe("done");
    expect(t.calls[1].options).toMatchObject({ hostname: "api.github.com", path: "/next" });
    expect(t.calls[1].options.headers).not.toHaveProperty("authorization");
  });

  it("returns the redirect itself when the caller asks for manual redirects", async () => {
    const t = fakeTransport([{ status: 302, headers: { location: "https://github.com/y" } }]);
    const res = await createGithubIPv4Fetch(t.request)("https://github.com/x", { redirect: "manual" });
    expect(res.status).toBe(302);
    expect(t.calls).toHaveLength(1);
  });

  it("stops after a few redirects, and never leaves https", async () => {
    const loop = Array.from({ length: 5 }, () => ({ status: 302, headers: { location: "https://github.com/x" } }));
    await expect(createGithubIPv4Fetch(fakeTransport(loop).request)("https://github.com/x")).rejects.toThrow(/Too many/);

    const t = fakeTransport([{ status: 302, headers: { location: "http://github.com/x" } }]);
    await expect(createGithubIPv4Fetch(t.request)("https://github.com/x")).rejects.toThrow(/non-https/);
  });
});

describe("githubUserinfoRequest (#210)", () => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it("uses the primary email when the profile has none", async () => {
    const urls: string[] = [];
    const doFetch = (async (url: string) => {
      urls.push(url);
      return url.endsWith("/user")
        ? json({ id: 1, login: "ada", email: null })
        : json([{ email: "other@x.test" }, { email: "ada@x.test", primary: true }]);
    }) as typeof fetch;
    const profile = await githubUserinfoRequest({ tokens: { access_token: "t" } }, doFetch);
    expect(profile.email).toBe("ada@x.test");
    expect(urls).toEqual(["https://api.github.com/user", "https://api.github.com/user/emails"]);
  });

  it("fails when GitHub refuses the profile", async () => {
    const doFetch = (async () => json({ message: "Bad credentials" }, 401)) as unknown as typeof fetch;
    await expect(githubUserinfoRequest({ tokens: {} }, doFetch)).rejects.toThrow(/401/);
  });
});

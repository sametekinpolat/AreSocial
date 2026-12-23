import { describe, expect, it } from "vitest";
import { withoutSessionRefresh, writesSessionCookie } from "@/lib/session-cookie";

describe("writesSessionCookie", () => {
  it("is true for a session token being written, chunks and the secure name included", () => {
    expect(writesSessionCookie("authjs.session-token=eyJ; Path=/; Expires=Thu, 21 Jan 2027 10:00:00 GMT; HttpOnly")).toBe(true);
    expect(writesSessionCookie("authjs.session-token.1=eyJ; Path=/; HttpOnly")).toBe(true);
    expect(writesSessionCookie("__Secure-authjs.session-token=eyJ; Path=/; Secure; HttpOnly")).toBe(true);
  });

  it("is false for a session token being cleared", () => {
    expect(writesSessionCookie("authjs.session-token=; Path=/; Max-Age=0; HttpOnly")).toBe(false);
    expect(writesSessionCookie("authjs.session-token=eyJ; Path=/; max-age=0")).toBe(false);
  });

  it("is false for other cookies", () => {
    expect(writesSessionCookie("authjs.csrf-token=abc; Path=/")).toBe(false);
    expect(writesSessionCookie("authjs.session-tokenish=abc; Path=/")).toBe(false);
    expect(writesSessionCookie("aresocial-signed-out=REVOKED; Path=/")).toBe(false);
  });
});

describe("withoutSessionRefresh", () => {
  it("drops the rolled session token and keeps every other cookie", () => {
    const response = new Response(null, { status: 200 });
    response.headers.append("set-cookie", "authjs.session-token=old; Path=/; HttpOnly");
    response.headers.append("set-cookie", "authjs.session-token.1=; Path=/; Max-Age=0");
    response.headers.append("set-cookie", "theme=dark; Path=/");
    response.headers.set("x-other", "kept");

    const out = withoutSessionRefresh(response);
    expect(out.headers.getSetCookie()).toEqual(["authjs.session-token.1=; Path=/; Max-Age=0", "theme=dark; Path=/"]);
    expect(out.headers.get("x-other")).toBe("kept");
  });

  it("leaves a response without a session token as it is", () => {
    const response = new Response(null, { status: 307, headers: { location: "/login" } });
    expect(withoutSessionRefresh(response)).toBe(response);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});

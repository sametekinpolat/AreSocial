import { describe, expect, it } from "vitest";
import { clientPort, currentOrigin, MissingOriginError, originFromHeaders, runWithOrigin, SYSTEM_ORIGIN } from "@/lib/origin";

/** Request origins for ContentOrigin rows (#267). */

const headers = (h: Record<string, string>) => new Headers(h);

describe("clientPort", () => {
  it("reads the proxy's port header behind a trusted proxy", () => {
    expect(clientPort(headers({ "x-client-port": "51234" }), { TRUSTED_PROXY_HOPS: "1" })).toBe(51234);
    // The last value is the one our proxy appended.
    expect(clientPort(headers({ "x-client-port": "1, 443" }), { TRUSTED_PROXY_HOPS: "1" })).toBe(443);
  });

  it("uses CLIENT_PORT_HEADER when set", () => {
    const h = headers({ "cf-client-port": "40000", "x-client-port": "1" });
    expect(clientPort(h, { TRUSTED_PROXY_HOPS: "1", CLIENT_PORT_HEADER: "cf-client-port" })).toBe(40000);
  });

  it("ignores the header without a trusted proxy, since the client could send anything", () => {
    expect(clientPort(headers({ "x-client-port": "51234" }), { TRUSTED_PROXY_HOPS: "0" })).toBeNull();
  });

  it.each(["", "abc", "0", "65536", "123456", "12.5", "-1"])("refuses %j", (value) => {
    expect(clientPort(headers({ "x-client-port": value }), { TRUSTED_PROXY_HOPS: "1" })).toBeNull();
  });
});

describe("request origin", () => {
  it("is set for the request's work only, and missing outside it", async () => {
    const origin = { ...SYSTEM_ORIGIN, client: "WEB" as const, ip: "203.0.113.1" };
    await runWithOrigin(origin, async () => {
      await Promise.resolve();
      expect(currentOrigin()).toBe(origin);
    });
    expect(() => currentOrigin()).toThrow(MissingOriginError);
  });

  it("reads address and user agent from headers", () => {
    const origin = originFromHeaders(headers({ "x-forwarded-for": "198.51.100.9", "user-agent": "UA" }), "MOBILE", {
      mobileSessionId: "s1",
    });
    expect(origin).toMatchObject({ client: "MOBILE", mobileSessionId: "s1", webSessionId: null, ip: "198.51.100.9", userAgent: "UA" });
  });
});

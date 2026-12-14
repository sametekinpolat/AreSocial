import { describe, expect, it } from "vitest";
import { ipFromHeaders, trustedProxyHops, UNKNOWN_IP } from "@/lib/request-ip";

const h = (init: Record<string, string>) => new Headers(init);

describe("ipFromHeaders (#199)", () => {
  it("takes the address the proxy appended, not what the client sent", () => {
    // The client sent "1.2.3.4"; nginx appended the real address.
    expect(ipFromHeaders(h({ "x-forwarded-for": "1.2.3.4, 198.51.100.7" }), 1)).toBe("198.51.100.7");
    expect(ipFromHeaders(h({ "x-forwarded-for": "198.51.100.7" }), 1)).toBe("198.51.100.7");
  });

  it("counts hops from the right", () => {
    const header = h({ "x-forwarded-for": "6.6.6.6, 198.51.100.7, 10.0.0.2" });
    expect(ipFromHeaders(header, 2)).toBe("198.51.100.7");
    expect(ipFromHeaders(header, 1)).toBe("10.0.0.2");
  });

  it("uses the leftmost entry when there are fewer entries than hops", () => {
    expect(ipFromHeaders(h({ "x-forwarded-for": "198.51.100.7" }), 3)).toBe("198.51.100.7");
  });

  it("ignores empty entries", () => {
    expect(ipFromHeaders(h({ "x-forwarded-for": "1.2.3.4, , 198.51.100.7 ," }), 1)).toBe("198.51.100.7");
  });

  it("trusts no header without a proxy", () => {
    expect(ipFromHeaders(h({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "5.6.7.8" }), 0)).toBe(UNKNOWN_IP);
  });

  it("falls back to x-real-ip, then the placeholder", () => {
    expect(ipFromHeaders(h({ "x-real-ip": "198.51.100.9" }), 1)).toBe("198.51.100.9");
    expect(ipFromHeaders(h({}), 1)).toBe(UNKNOWN_IP);
  });
});

describe("trustedProxyHops", () => {
  it("defaults to one proxy and rejects nonsense", () => {
    expect(trustedProxyHops({})).toBe(1);
    expect(trustedProxyHops({ TRUSTED_PROXY_HOPS: "" })).toBe(1);
    expect(trustedProxyHops({ TRUSTED_PROXY_HOPS: "0" })).toBe(0);
    expect(trustedProxyHops({ TRUSTED_PROXY_HOPS: "2" })).toBe(2);
    expect(trustedProxyHops({ TRUSTED_PROXY_HOPS: "-1" })).toBe(1);
    expect(trustedProxyHops({ TRUSTED_PROXY_HOPS: "abc" })).toBe(1);
  });
});

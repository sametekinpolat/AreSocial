import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { lookupIp, resetGeoip } from "@/lib/geoip";
import { browserLabel, parseUserAgent, storedUserAgent } from "@/lib/user-agent";
import { sessionOrigin, sessionPlace } from "@aresocial/shared/sessions";

/** Session details for Settings → Devices (#266). */

const FIXTURES = fileURLToPath(new URL("../fixtures/geoip", import.meta.url));

describe("lookupIp", () => {
  afterEach(() => resetGeoip());

  it("finds city, country and network in the local files", async () => {
    expect(await lookupIp("89.160.20.112", FIXTURES)).toEqual({ city: "Linköping", country: "Sweden", network: "Bredband2 AB" });
    expect(await lookupIp("81.2.69.142", FIXTURES)).toEqual({ city: "London", country: "United Kingdom", network: null });
  });

  it("gives nothing for private, loopback, unknown and malformed addresses", async () => {
    const none = { city: null, country: null, network: null };
    for (const ip of ["10.0.0.1", "192.168.1.5", "127.0.0.1", "::1", "203.0.113.9", "not an ip", "", null]) {
      expect(await lookupIp(ip, FIXTURES), String(ip)).toEqual(none);
    }
  });

  it("works without the files: every place is unknown", async () => {
    const warn = console.warn;
    console.warn = () => {};
    try {
      expect(await lookupIp("89.160.20.112", "/nonexistent/geoip")).toEqual({ city: null, country: null, network: null });
    } finally {
      console.warn = warn;
    }
  });
});

describe("browserLabel", () => {
  const UA = {
    chromeWindows:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    safariMac:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    safariIphone:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    chromeIphone:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
    firefoxLinux: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
    samsung:
      "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
    opera:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0",
  };

  it("names the common browsers and systems", () => {
    expect(browserLabel(UA.chromeWindows)).toBe("Chrome on Windows");
    expect(browserLabel(UA.edge)).toBe("Edge on Windows");
    expect(browserLabel(UA.safariMac)).toBe("Safari on macOS");
    expect(browserLabel(UA.safariIphone)).toBe("Safari on iOS");
    expect(browserLabel(UA.chromeIphone)).toBe("Chrome on iOS");
    expect(browserLabel(UA.firefoxLinux)).toBe("Firefox on Linux");
    expect(browserLabel(UA.samsung)).toBe("Samsung Internet on Android");
    expect(browserLabel(UA.opera)).toBe("Opera on Windows");
  });

  it("falls back when it can't tell", () => {
    expect(browserLabel("curl/8.5.0")).toBe("Unknown browser");
    expect(browserLabel(null)).toBe("Unknown browser");
    expect(parseUserAgent("Mozilla/5.0 (X11; Linux x86_64) Something/1.0")).toEqual({ browser: null, os: "Linux" });
    expect(browserLabel("Mozilla/5.0 (X11; Linux x86_64) Something/1.0")).toBe("Browser on Linux");
  });

  it("caps what is stored", () => {
    expect(storedUserAgent("x".repeat(2000))).toHaveLength(512);
    expect(storedUserAgent("")).toBeNull();
  });
});

describe("sessionOrigin", () => {
  it("joins place, network and address, skipping what's unknown", () => {
    expect(sessionOrigin({ city: "Istanbul", country: "Turkey", network: "Turk Telekom", ip: "88.230.10.4" })).toBe(
      "Istanbul, Turkey · Turk Telekom · 88.230.10.4"
    );
    expect(sessionOrigin({ city: null, country: "Turkey", network: null, ip: "88.230.10.4" })).toBe("Turkey · 88.230.10.4");
    expect(sessionOrigin({ city: null, country: null, network: null, ip: null })).toBe("Unknown location");
    expect(sessionPlace({ city: null, country: null })).toBe("Unknown location");
  });
});

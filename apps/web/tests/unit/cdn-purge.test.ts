import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PURGE_URLS_PER_REQUEST, isCdnPurgeEnabled, purgeMediaFromCdn } from "@/lib/media/cdn";

const ENV = { CLOUDFLARE_ZONE_ID: "zone1", CLOUDFLARE_PURGE_TOKEN: "secret" };

describe("CDN purge of removed media (#102)", () => {
  beforeEach(() => vi.stubEnv("MEDIA_PUBLIC_BASE_URL", "https://media.test/arel-media/"));
  afterEach(() => vi.unstubAllEnvs());

  it("does nothing unless both the zone and the token are set", async () => {
    const fetchFn = vi.fn();
    expect(isCdnPurgeEnabled({})).toBe(false);
    expect(isCdnPurgeEnabled({ CLOUDFLARE_ZONE_ID: "zone1", CLOUDFLARE_PURGE_TOKEN: " " })).toBe(false);
    expect(await purgeMediaFromCdn(["posts/a/sm.webp"], { CLOUDFLARE_ZONE_ID: "zone1" }, fetchFn)).toBe(0);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("purges the public URLs, at most 100 per request", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 200 }));
    const keys = Array.from({ length: 150 }, (_, i) => `posts/m${i}/sm.webp`);
    expect(await purgeMediaFromCdn(keys, ENV, fetchFn)).toBe(150);

    expect(fetchFn).toHaveBeenCalledTimes(2);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.cloudflare.com/client/v4/zones/zone1/purge_cache");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret");
    const files = JSON.parse(String(init.body)).files as string[];
    expect(files).toHaveLength(PURGE_URLS_PER_REQUEST);
    expect(files[0]).toBe("https://media.test/arel-media/posts/m0/sm.webp");
    const second = JSON.parse(String((fetchFn.mock.calls[1] as unknown as [string, RequestInit])[1].body)).files;
    expect(second).toHaveLength(50);
  });

  it("never throws: a failed purge is only logged", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const down = vi.fn(async () => {
      throw new Error("network down");
    });
    const refused = vi.fn(async () => new Response("{}", { status: 403 }));
    expect(await purgeMediaFromCdn(["posts/a/sm.webp"], ENV, down)).toBe(0);
    expect(await purgeMediaFromCdn(["posts/a/sm.webp"], ENV, refused)).toBe(0);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

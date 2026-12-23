import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import { mmdbFromTar, updateGeoipDatabases } from "@/lib/geoip-update";

/** The weekly GeoLite2 download (#266). */

function tarEntry(name: string, body: Buffer): Buffer {
  const header = Buffer.alloc(512);
  header.write(name, 0, "utf8");
  header.write(body.length.toString(8).padStart(11, "0") + "\0", 124, "utf8");
  header.write("0", 156, "utf8");
  const padded = Buffer.alloc(Math.ceil(body.length / 512) * 512);
  body.copy(padded);
  return Buffer.concat([header, padded]);
}

const tar = (...entries: Buffer[]) => Buffer.concat([...entries, Buffer.alloc(1024)]);

describe("mmdbFromTar", () => {
  it("finds the database among the archive's files", () => {
    const archive = tar(
      tarEntry("GeoLite2-City_20261216/LICENSE.txt", Buffer.from("licence text that is long enough")),
      tarEntry("GeoLite2-City_20261216/GeoLite2-City.mmdb", Buffer.from("MMDB-BYTES"))
    );
    expect(mmdbFromTar(archive)?.toString()).toBe("MMDB-BYTES");
    expect(mmdbFromTar(tar(tarEntry("README", Buffer.from("x"))))).toBeNull();
  });
});

describe("updateGeoipDatabases", () => {
  let dir: string | null = null;
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
    dir = null;
  });

  function fakeMaxMind(options: { badChecksum?: boolean } = {}) {
    const seen: { url: string; auth: string | null }[] = [];
    const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
      const href = String(url);
      const edition = /databases\/([^/]+)\//.exec(href)![1];
      seen.push({ url: href, auth: new Headers(init?.headers).get("authorization") });
      const archive = gzipSync(tar(tarEntry(`${edition}_1/${edition}.mmdb`, Buffer.from(`${edition}-data`))));
      if (href.endsWith("suffix=tar.gz")) return new Response(archive);
      const sum = options.badChecksum ? "0".repeat(64) : createHash("sha256").update(archive).digest("hex");
      return new Response(`${sum}  ${edition}.tar.gz\n`);
    }) as typeof fetch;
    return { fetchImpl, seen };
  }

  it("does nothing without a MaxMind account", async () => {
    expect(await updateGeoipDatabases({}, fakeMaxMind().fetchImpl)).toEqual({ skipped: "not-configured" });
  });

  it("downloads City and ASN with the account's key and swaps the files in", async () => {
    dir = await mkdtemp(join(tmpdir(), "geoip-"));
    const { fetchImpl, seen } = fakeMaxMind();
    const env = { MAXMIND_ACCOUNT_ID: "123", MAXMIND_LICENSE_KEY: "secret", GEOIP_DIR: dir };

    expect(await updateGeoipDatabases(env, fetchImpl)).toEqual({ updated: ["GeoLite2-City.mmdb", "GeoLite2-ASN.mmdb"] });
    expect(await readFile(join(dir, "GeoLite2-City.mmdb"), "utf8")).toBe("GeoLite2-City-data");
    expect(await readFile(join(dir, "GeoLite2-ASN.mmdb"), "utf8")).toBe("GeoLite2-ASN-data");
    expect(seen[0]).toEqual({
      url: "https://download.maxmind.com/geoip/databases/GeoLite2-City/download?suffix=tar.gz",
      auth: `Basic ${Buffer.from("123:secret").toString("base64")}`,
    });
  });

  it("refuses a download whose checksum doesn't match", async () => {
    dir = await mkdtemp(join(tmpdir(), "geoip-"));
    const env = { MAXMIND_ACCOUNT_ID: "123", MAXMIND_LICENSE_KEY: "secret", GEOIP_DIR: dir };
    await expect(updateGeoipDatabases(env, fakeMaxMind({ badChecksum: true }).fetchImpl)).rejects.toThrow("checksum mismatch");
  });
});

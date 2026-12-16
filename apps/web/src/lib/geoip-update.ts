import { createHash } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { GEOIP_FILES, geoipDir, resetGeoip } from "@/lib/geoip";

/**
 * The worker's weekly "geoip-update" job (#266): downloads the free
 * GeoLite2 City and ASN databases into GEOIP_DIR. MaxMind's licence asks
 * that old copies are replaced within 30 days of a new release, and they
 * release twice a week, so weekly keeps us well inside that.
 *
 * Needs MAXMIND_ACCOUNT_ID and MAXMIND_LICENSE_KEY (free account). Without
 * them the job does nothing, and locations come from whatever files are in
 * GEOIP_DIR (for example DB-IP Lite copies put there by hand).
 */

const EDITIONS = { city: "GeoLite2-City", asn: "GeoLite2-ASN" } as const;

const downloadUrl = (edition: string, suffix: string) =>
  `https://download.maxmind.com/geoip/databases/${edition}/download?suffix=${suffix}`;

/** The first `.mmdb` file in a tar archive. */
export function mmdbFromTar(tar: Buffer): Buffer | null {
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) return null;
    const field = (start: number, length: number) =>
      header.subarray(start, start + length).toString("utf8").replace(/\0[\s\S]*$/, "").trim();
    const name = `${field(345, 155)}${field(345, 155) ? "/" : ""}${field(0, 100)}`;
    const size = parseInt(field(124, 12) || "0", 8);
    const type = field(156, 1);
    const start = offset + 512;
    if ((type === "0" || type === "") && name.endsWith(".mmdb")) return tar.subarray(start, start + size);
    offset = start + Math.ceil(size / 512) * 512;
  }
  return null;
}

type Fetch = typeof fetch;

async function download(edition: string, auth: string, fetchImpl: Fetch): Promise<Buffer> {
  const get = async (suffix: string) => {
    const response = await fetchImpl(downloadUrl(edition, suffix), {
      headers: { authorization: `Basic ${auth}` },
      redirect: "follow",
    });
    if (!response.ok) throw new Error(`${edition} ${suffix}: HTTP ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  };
  const archive = await get("tar.gz");
  // The checksum file is "<sha256>  <file name>".
  const expected = (await get("tar.gz.sha256")).toString("utf8").trim().split(/\s+/)[0]?.toLowerCase();
  const actual = createHash("sha256").update(archive).digest("hex");
  if (!expected || expected !== actual) throw new Error(`${edition}: checksum mismatch`);
  const mmdb = mmdbFromTar(gunzipSync(archive));
  if (!mmdb) throw new Error(`${edition}: no .mmdb in the archive`);
  return mmdb;
}

export type GeoipUpdate = { updated: string[] } | { skipped: "not-configured" };

export async function updateGeoipDatabases(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: Fetch = fetch
): Promise<GeoipUpdate> {
  const account = env.MAXMIND_ACCOUNT_ID?.trim();
  const key = env.MAXMIND_LICENSE_KEY?.trim();
  if (!account || !key) return { skipped: "not-configured" };

  const auth = Buffer.from(`${account}:${key}`).toString("base64");
  const dir = geoipDir(env);
  await mkdir(dir, { recursive: true });
  const updated: string[] = [];
  for (const kind of ["city", "asn"] as const) {
    const mmdb = await download(EDITIONS[kind], auth, fetchImpl);
    // Write beside, then rename: readers never see half a file.
    const target = join(dir, GEOIP_FILES[kind]);
    await writeFile(`${target}.tmp`, mmdb);
    await rename(`${target}.tmp`, target);
    updated.push(GEOIP_FILES[kind]);
  }
  resetGeoip();
  return { updated };
}

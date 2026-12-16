import { join } from "node:path";
import maxmind, { type AsnResponse, type CityResponse, type Reader } from "maxmind";

/**
 * Approximate location of an IP address, for Settings → Devices and the
 * new sign-in email (#266).
 *
 * Read from local MMDB files only: no address ever leaves the server, and
 * device location (GPS) is never asked for. The files live in GEOIP_DIR:
 *
 * - `GeoLite2-City.mmdb` and `GeoLite2-ASN.mmdb` (free, MaxMind account and
 *   MAXMIND_LICENSE_KEY needed; the worker's "geoip-update" job refreshes
 *   them weekly), or
 * - DB-IP Lite files renamed to those names (free, no account, CC BY 4.0:
 *   needs a "by DB-IP" link where locations are shown).
 *
 * Missing files are not an error: every address is then "unknown".
 */

export type IpLocation = { city: string | null; country: string | null; network: string | null };

export const UNKNOWN_LOCATION: IpLocation = { city: null, country: null, network: null };

export const GEOIP_FILES = { city: "GeoLite2-City.mmdb", asn: "GeoLite2-ASN.mmdb" } as const;

export function geoipDir(env: Record<string, string | undefined> = process.env): string {
  return env.GEOIP_DIR?.trim() || join(process.cwd(), "data", "geoip");
}

type Readers = { city: Reader<CityResponse> | null; asn: Reader<AsnResponse> | null };

let readers: Promise<Readers> | null = null;
let readersDir: string | null = null;

async function openOrNull<T extends CityResponse | AsnResponse>(path: string): Promise<Reader<T> | null> {
  try {
    // watchForUpdates: the weekly update swaps the file in place.
    return await maxmind.open<T>(path, { watchForUpdates: true, watchForUpdatesNonPersistent: true });
  } catch {
    return null;
  }
}

function load(dir: string): Promise<Readers> {
  if (!readers || readersDir !== dir) {
    readersDir = dir;
    readers = Promise.all([
      openOrNull<CityResponse>(join(dir, GEOIP_FILES.city)),
      openOrNull<AsnResponse>(join(dir, GEOIP_FILES.asn)),
    ]).then(([city, asn]) => {
      if (!city && !asn) console.warn(`[geoip] no location files in ${dir}; locations show as unknown`);
      return { city, asn };
    });
  }
  return readers;
}

/** Forgets opened files, e.g. after the update job replaced them or in tests. */
export function resetGeoip() {
  readers = null;
  readersDir = null;
}

/**
 * City, country and network of `ip`. Private, loopback and unparseable
 * addresses, and addresses the files don't know, give nulls.
 */
export async function lookupIp(ip: string | null | undefined, dir = geoipDir()): Promise<IpLocation> {
  if (!ip || !maxmind.validate(ip)) return UNKNOWN_LOCATION;
  const { city, asn } = await load(dir);
  try {
    const place = city?.get(ip) ?? null;
    const net = asn?.get(ip) ?? null;
    return {
      city: place?.city?.names?.en ?? null,
      country: place?.country?.names?.en ?? place?.registered_country?.names?.en ?? null,
      network: net?.autonomous_system_organization ?? null,
    };
  } catch {
    return UNKNOWN_LOCATION;
  }
}


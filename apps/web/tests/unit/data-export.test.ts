import { mkdtemp, open, readdir, readFile, rm, type FileHandle } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dosDateTime, ZipTooLargeError, ZipWriter } from "@/lib/data-export/zip";
import { openTempFile } from "@/lib/data-export/temp-file";
import { EXPORT_FILES, exportReadme, MEDIA_FOLDER } from "@/lib/data-export/files";
import { dataExportDir, dataExportJobLimits, dataExportKey } from "@/lib/data-export/config";
import { mediaIdOfKey } from "@/lib/media/keys";
import { readZip } from "../helpers/read-zip";

let dir: string;
let file: FileHandle;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "zip-test-"));
  file = await open(join(dir, "a.zip"), "w");
});
afterEach(async () => {
  await file.close();
  await rm(dir, { recursive: true, force: true });
});

describe("ZipWriter", () => {
  it("writes an archive that reads back with the same contents", async () => {
    const zip = new ZipWriter(file, 10 * 1024 * 1024);
    const json = Buffer.from(JSON.stringify({ hello: "dünya", list: Array(200).fill("repeat") }), "utf8");
    const photo = Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 7919) % 256));
    await zip.add("README.md", Buffer.from("# Hi"));
    await zip.add("posts.json", json);
    await zip.add("media/ğ.webp", photo, { compress: false });
    await zip.add("empty.json", Buffer.alloc(0));
    const size = await zip.finish();

    const bytes = await readFile(join(dir, "a.zip"));
    expect(bytes.byteLength).toBe(size);
    const files = readZip(bytes);
    expect([...files.keys()]).toEqual(["README.md", "posts.json", "media/ğ.webp", "empty.json"]);
    expect(files.get("posts.json")!.equals(json)).toBe(true);
    expect(files.get("media/ğ.webp")!.equals(photo)).toBe(true);
    expect(files.get("empty.json")!.byteLength).toBe(0);
    // Repetitive JSON is deflated.
    expect(size).toBeLessThan(json.byteLength + photo.byteLength);
  });

  it("refuses to grow past the size limit", async () => {
    const zip = new ZipWriter(file, 1000);
    await zip.add("small.txt", Buffer.from("ok"));
    await expect(zip.add("big.bin", Buffer.alloc(2000, 1), { compress: false })).rejects.toBeInstanceOf(ZipTooLargeError);
  });

  it("refuses duplicate names", async () => {
    const zip = new ZipWriter(file, 1000);
    await zip.add("a.json", Buffer.from("1"));
    await expect(zip.add("a.json", Buffer.from("2"))).rejects.toThrow(/Duplicate/);
  });

  it("encodes MS-DOS dates", () => {
    const { date, time } = dosDateTime(new Date(2026, 11, 12, 14, 30, 59));
    expect(date).toBe(((2026 - 1980) << 9) | (12 << 5) | 12);
    expect(time).toBe((14 << 11) | (30 << 5) | 29);
    // Dates before 1980 can't be stored; they clamp to 1980.
    expect(dosDateTime(new Date(1970, 0, 1)).date >> 9).toBe(0);
  });
});

describe("openTempFile (#390)", () => {
  it("can be written and read back, but has no name in the folder", async () => {
    const temp = await openTempFile(dir);
    expect(await readdir(dir)).toEqual(["a.zip"]);
    await temp.writeFile("personal");
    const chunks: Buffer[] = [];
    for await (const chunk of temp.createReadStream({ start: 0, autoClose: false })) chunks.push(chunk as Buffer);
    expect(Buffer.concat(chunks).toString()).toBe("personal");
    await temp.close();
    expect(await readdir(dir)).toEqual(["a.zip"]);
  });
});

describe("export README", () => {
  it("describes every file the export writes, and the media folder", () => {
    const readme = exportReadme(new Date("2026-12-12T10:00:00Z"));
    for (const name of Object.keys(EXPORT_FILES)) expect(readme).toContain(`**${name}**`);
    expect(readme).toContain(`**${MEDIA_FOLDER}/**`);
    expect(readme).toContain("2026-12-12T10:00:00.000Z");
  });

  it("says what is left out, and why (#473)", () => {
    const readme = exportReadme(new Date());
    expect(readme).toContain("## What is not included");
    for (const part of ["Secrets", "Who reported you", "Records kept as evidence"]) expect(readme).toContain(`**${part}`);
  });

  it("only lists JSON files", () => {
    for (const name of Object.keys(EXPORT_FILES)) expect(name).toMatch(/^[a-z-]+\.json$/);
  });
});

describe("export config", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds exports in DATA_EXPORT_DIR, or the temp folder without it (#390)", () => {
    vi.stubEnv("DATA_EXPORT_DIR", " ");
    expect(dataExportDir()).toBe(tmpdir());
    vi.stubEnv("DATA_EXPORT_DIR", "/data/exports");
    expect(dataExportDir()).toBe("/data/exports");
  });

  it("keeps exports out of media reconciliation", () => {
    const key = dataExportKey("3f2a1c4e-0b5d-4c8e-9f7a-1234567890ab");
    expect(key).toBe("exports/3f2a1c4e-0b5d-4c8e-9f7a-1234567890ab.zip");
    expect(mediaIdOfKey("VAULT", key)).toBeNull();
  });

  it("never allows a ZIP64-sized archive", () => {
    const before = process.env.DATA_EXPORT_MAX_MB;
    process.env.DATA_EXPORT_MAX_MB = "999999";
    expect(dataExportJobLimits().maxBytes).toBeLessThan(2 ** 32);
    process.env.DATA_EXPORT_MAX_MB = before ?? "";
    expect(dataExportJobLimits().maxBytes).toBe(3072 * 1024 * 1024);
  });
});

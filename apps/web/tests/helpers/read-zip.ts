import { crc32, inflateRawSync } from "node:zlib";

/**
 * Reads a ZIP the way an unzip tool does: from the central directory at the
 * end, checking each entry's local header and CRC. Test-only; enough for
 * the archives src/lib/data-export/zip.ts writes.
 */
export function readZip(zip: Buffer): Map<string, Buffer> {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("No end of central directory");
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const files = new Map<string, Buffer>();

  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error(`Bad central header ${i}`);
    const method = zip.readUInt16LE(at + 10);
    const crc = zip.readUInt32LE(at + 16);
    const packedSize = zip.readUInt32LE(at + 20);
    const size = zip.readUInt32LE(at + 24);
    const nameLength = zip.readUInt16LE(at + 28);
    const extraLength = zip.readUInt16LE(at + 30);
    const commentLength = zip.readUInt16LE(at + 32);
    const offset = zip.readUInt32LE(at + 42);
    const name = zip.subarray(at + 46, at + 46 + nameLength).toString("utf8");

    if (zip.readUInt32LE(offset) !== 0x04034b50) throw new Error(`Bad local header for ${name}`);
    const localName = zip.readUInt16LE(offset + 26);
    const localExtra = zip.readUInt16LE(offset + 28);
    const start = offset + 30 + localName + localExtra;
    const packed = zip.subarray(start, start + packedSize);
    const data = method === 8 ? inflateRawSync(packed) : Buffer.from(packed);
    if (data.byteLength !== size) throw new Error(`Wrong size for ${name}`);
    if (crc32(data) !== crc) throw new Error(`Wrong CRC for ${name}`);

    files.set(name, data);
    at += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

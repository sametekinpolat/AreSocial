import { open, type FileHandle } from "node:fs/promises";
import { promisify } from "node:util";
import { crc32, deflateRaw } from "node:zlib";

const deflate = promisify(deflateRaw);

/**
 * A minimal ZIP writer for data exports (#157): entries are written one
 * after another into a file, so memory stays at one entry at a time. Text
 * is deflated; photos are stored as they are (already compressed). No
 * ZIP64, so the archive must stay under 4 GB (see dataExportJobLimits).
 */

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_CENTRAL_DIR = 0x06054b50;
const VERSION = 20; // 2.0: deflate and folders
const UTF8_NAMES = 1 << 11;
const STORE = 0;
const DEFLATE = 8;
const MAX_32 = 0xffffffff;

export class ZipTooLargeError extends Error {
  constructor() {
    super("The archive is larger than the allowed size.");
    this.name = "ZipTooLargeError";
  }
}

type CentralEntry = {
  name: Buffer;
  method: number;
  crc: number;
  compressedSize: number;
  size: number;
  offset: number;
  time: number;
  date: number;
};

/** MS-DOS time and date fields (local time, 2-second steps). */
export function dosDateTime(at: Date): { time: number; date: number } {
  const year = Math.max(at.getFullYear(), 1980);
  return {
    time: (at.getHours() << 11) | (at.getMinutes() << 5) | Math.floor(at.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate(),
  };
}

export class ZipWriter {
  private entries: CentralEntry[] = [];
  private offset = 0;
  private names = new Set<string>();

  private constructor(
    private file: FileHandle,
    private maxBytes: number,
    private now: Date
  ) {}

  static async create(path: string, maxBytes: number, now = new Date()): Promise<ZipWriter> {
    return new ZipWriter(await open(path, "w"), maxBytes, now);
  }

  /** Bytes written so far. */
  get size(): number {
    return this.offset;
  }

  /** Adds one file. `name` uses forward slashes, e.g. "media/abc.webp". */
  async add(name: string, data: Buffer, { compress = true }: { compress?: boolean } = {}) {
    if (this.names.has(name)) throw new Error(`Duplicate ZIP entry: ${name}`);
    this.names.add(name);

    const nameBytes = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const packed = compress ? await deflate(data) : data;
    // Deflate can grow incompressible data; store it then.
    const method = compress && packed.byteLength < data.byteLength ? DEFLATE : STORE;
    const body = method === DEFLATE ? packed : data;
    const { time, date } = dosDateTime(this.now);

    const header = Buffer.alloc(30);
    header.writeUInt32LE(LOCAL_HEADER, 0);
    header.writeUInt16LE(VERSION, 4);
    header.writeUInt16LE(UTF8_NAMES, 6);
    header.writeUInt16LE(method, 8);
    header.writeUInt16LE(time, 10);
    header.writeUInt16LE(date, 12);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(body.byteLength, 18);
    header.writeUInt32LE(data.byteLength, 22);
    header.writeUInt16LE(nameBytes.byteLength, 26);
    header.writeUInt16LE(0, 28);

    // Room for this entry plus its central record and the end record.
    const needed = header.byteLength + nameBytes.byteLength + body.byteLength + 46 + nameBytes.byteLength + 22;
    const tooMany = this.entries.length >= 0xffff; // the end record counts entries in 16 bits
    if (tooMany || this.offset + needed > Math.min(this.maxBytes, MAX_32) || data.byteLength > MAX_32) {
      throw new ZipTooLargeError();
    }

    this.entries.push({
      name: nameBytes,
      method,
      crc,
      compressedSize: body.byteLength,
      size: data.byteLength,
      offset: this.offset,
      time,
      date,
    });
    await this.write(header);
    await this.write(nameBytes);
    await this.write(body);
  }

  /** Writes the central directory and closes the file. Returns the archive size. */
  async finish(): Promise<number> {
    const start = this.offset;
    for (const e of this.entries) {
      const record = Buffer.alloc(46);
      record.writeUInt32LE(CENTRAL_HEADER, 0);
      record.writeUInt16LE(VERSION, 4); // made by
      record.writeUInt16LE(VERSION, 6); // needed to extract
      record.writeUInt16LE(UTF8_NAMES, 8);
      record.writeUInt16LE(e.method, 10);
      record.writeUInt16LE(e.time, 12);
      record.writeUInt16LE(e.date, 14);
      record.writeUInt32LE(e.crc, 16);
      record.writeUInt32LE(e.compressedSize, 20);
      record.writeUInt32LE(e.size, 24);
      record.writeUInt16LE(e.name.byteLength, 28);
      // Extra, comment, disk number, internal and external attributes stay 0.
      record.writeUInt32LE(e.offset, 42);
      await this.write(record);
      await this.write(e.name);
    }
    const end = Buffer.alloc(22);
    end.writeUInt32LE(END_OF_CENTRAL_DIR, 0);
    end.writeUInt16LE(this.entries.length, 8);
    end.writeUInt16LE(this.entries.length, 10);
    end.writeUInt32LE(this.offset - start, 12);
    end.writeUInt32LE(start, 16);
    await this.write(end);
    await this.file.close();
    return this.offset;
  }

  /** Closes the file without finishing it (the caller deletes it). */
  async abort() {
    await this.file.close().catch(() => {});
  }

  private async write(chunk: Buffer) {
    await this.file.write(chunk);
    this.offset += chunk.byteLength;
  }
}

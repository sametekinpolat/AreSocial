import { randomUUID } from "node:crypto";
import { open, rm, type FileHandle } from "node:fs/promises";
import { join } from "node:path";

/**
 * A file without a name (#390): readable and writable through the handle, but
 * gone from the folder before anything is written. The system frees the space
 * when the handle is closed or the process ends, however it ends, so an
 * export never stays on the disk.
 */
export async function openTempFile(dir: string): Promise<FileHandle> {
  const path = join(dir, `aresocial-export-${randomUUID()}.zip`);
  const file = await open(path, "wx+", 0o600);
  try {
    await rm(path);
  } catch (error) {
    await file.close();
    throw error;
  }
  return file;
}

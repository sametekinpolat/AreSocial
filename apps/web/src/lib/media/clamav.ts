import net from "node:net";

/**
 * Optional antivirus scan through a clamd daemon (INSTREAM protocol), e.g.
 * the `clamav/clamav` Docker image on port 3310. Enabled by CLAMAV_HOST.
 *
 * Images are re-encoded anyway, which is what neutralises payloads hidden in
 * them; scanning adds a signature check of the original bytes (known
 * malware, EICAR) and matters most for formats we can't re-encode yet.
 */

const CHUNK = 64 * 1024;
const TIMEOUT_MS = 30_000;

export type ScanResult = { clean: true } | { clean: false; signature: string };

export function isScannerEnabled(): boolean {
  return !!process.env.CLAMAV_HOST?.trim();
}

/** Throws on connection problems so the job is retried; never "clean" on error. */
export function scanBuffer(data: Buffer): Promise<ScanResult> {
  const host = process.env.CLAMAV_HOST!.trim();
  const port = Number(process.env.CLAMAV_PORT || 3310);

  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const replies: Buffer[] = [];
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      fn();
    };

    socket.setTimeout(TIMEOUT_MS, () => finish(() => reject(new Error("clamd scan timed out"))));
    socket.on("error", (error) => finish(() => reject(error)));
    socket.on("data", (chunk) => replies.push(chunk));
    socket.on("end", () =>
      finish(() => {
        const reply = Buffer.concat(replies).toString("utf8").replace(/\0/g, "").trim();
        // "stream: OK" | "stream: <Signature> FOUND" | "INSTREAM size limit exceeded. ERROR"
        if (reply.endsWith("OK")) resolve({ clean: true });
        else if (reply.endsWith("FOUND")) resolve({ clean: false, signature: reply.replace(/^stream:\s*/, "").replace(/\s*FOUND$/, "") });
        else reject(new Error(`clamd error: ${reply || "empty reply"}`));
      })
    );

    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let i = 0; i < data.length; i += CHUNK) {
        const part = data.subarray(i, i + CHUNK);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(part.length);
        socket.write(size);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4)); // zero-length chunk ends the stream
    });
  });
}

/** True when clamd answers PING with PONG within a few seconds. */
export function pingScanner(timeoutMs = 3_000): Promise<boolean> {
  const host = process.env.CLAMAV_HOST!.trim();
  const port = Number(process.env.CLAMAV_PORT || 3310);
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let reply = "";
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.on("error", () => done(false));
    socket.on("connect", () => socket.write("zPING\0"));
    socket.on("data", (chunk) => {
      reply += chunk.toString("utf8");
      if (reply.includes("PONG")) done(true);
    });
    socket.on("end", () => done(reply.includes("PONG")));
  });
}

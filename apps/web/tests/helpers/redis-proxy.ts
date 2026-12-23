import { connect, createServer, type AddressInfo, type Socket } from "node:net";

/**
 * A TCP proxy in front of the test Redis, so tests can take Redis away
 * without touching the server, which other processes share:
 *
 * - `stop`: connections drop and new ones are refused.
 * - `freeze`: connections stay open but nothing gets through. `resume`
 *   delivers what was held back, like a server that was paused.
 */
export async function redisProxy(redisUrl: string) {
  const target = new URL(redisUrl);
  const sockets = new Set<Socket>();
  let frozen = false;
  let held: (() => void)[] = [];
  let port = 0;

  const server = createServer((client) => {
    const upstream = connect(Number(target.port || 6379), target.hostname);
    for (const [from, to] of [
      [client, upstream],
      [upstream, client],
    ]) {
      sockets.add(from);
      from.on("error", () => {});
      from.on("close", () => {
        sockets.delete(from);
        to.destroy();
      });
      from.on("data", (data) => {
        const pass = () => void (to.destroyed || to.write(data));
        if (frozen) held.push(pass);
        else pass();
      });
    }
  });
  const start = async () => {
    if (server.listening) return;
    await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  };
  const resume = () => {
    frozen = false;
    held.forEach((pass) => pass());
    held = [];
  };

  await start();
  const url = new URL(redisUrl);
  url.hostname = "127.0.0.1";
  url.port = String(port);

  return {
    url: url.toString(),
    start,
    resume,
    freeze: () => void (frozen = true),
    stop: async () => {
      if (!server.listening) return;
      const closed = new Promise((resolve) => server.close(resolve));
      sockets.forEach((socket) => socket.destroy());
      await closed;
    },
    /** Open connections from clients and to Redis. */
    connections: () => sockets.size,
  };
}

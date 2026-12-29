import { createServer, type AddressInfo, type Server, type Socket } from "node:net";
import nodemailer from "nodemailer";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

const countEmail = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/email-counter", () => ({ countEmail }));

import { sendTwoFactorCodeEmail, sendVerificationEmail } from "@/lib/mail";

/** What sending does when the mail server fails (#404): the real nodemailer against fake servers on this computer. */

const SMTP = { SMTP_HOST: "127.0.0.1", SMTP_PORT: "587", SMTP_USER: "mail-user", SMTP_PASSWORD: "mail-password" };
let logs: MockInstance[] = [];

let server: Server | null = null;
const sockets = new Set<Socket>();

/** Starts a server, points the SMTP settings at it and collects what it receives. */
async function listen(onConnect: (socket: Socket) => void, onLine: (line: string, socket: Socket) => void = () => {}) {
  const received: string[] = [];
  server = createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    socket.on("data", (data) => {
      for (const line of data.toString().split("\r\n").filter(Boolean)) {
        received.push(line);
        onLine(line, socket);
      }
    });
    onConnect(socket);
  });
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  process.env.SMTP_PORT = String((server.address() as AddressInfo).port);
  return received;
}

const logged = () => JSON.stringify(logs.flatMap((log) => log.mock.calls));

beforeEach(() => {
  countEmail.mockClear();
  Object.assign(process.env, SMTP);
  logs = (["log", "warn", "error"] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}));
});

afterEach(async () => {
  for (const key of Object.keys(SMTP)) delete process.env[key];
  for (const socket of sockets) socket.destroy();
  sockets.clear();
  if (server) await new Promise((resolve) => server!.close(resolve));
  server = null;
  vi.restoreAllMocks();
});

describe("a failed send", () => {
  it("reaches the caller when nothing answers on the port", async () => {
    await listen(() => {});
    await new Promise((resolve) => server!.close(resolve));
    server = null;
    await expect(sendVerificationEmail("ada@example.test", "TOKEN", "ada", 60)).rejects.toThrow(/^Email not sent \(E\w+\)$/);
    // Nothing reached the provider, so its limit isn't used (#452).
    expect(countEmail).not.toHaveBeenCalled();
  });

  it("gives up after 10 seconds and closes the connection when the server never answers", async () => {
    let closed!: () => void;
    const connectionClosed = new Promise<void>((resolve) => (closed = resolve));
    await listen((socket) => socket.on("close", closed));
    const realTimeout = AbortSignal.timeout.bind(AbortSignal);
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => realTimeout(200));

    await expect(sendVerificationEmail("ada@example.test", "TOKEN", "ada", 60)).rejects.toThrow("Email not sent (EABORT)");
    expect(timeout).toHaveBeenCalledWith(10_000);
    await connectionClosed;
    // It counts (#406): the provider may have accepted it.
    expect(countEmail).toHaveBeenCalledTimes(1);
  });

  it("keeps codes, links and the server's reply out of the error and the log", async () => {
    // Nothing here may be quoted back, not even by a server that repeats the message.
    vi.spyOn(nodemailer, "createTransport").mockReturnValue({
      sendMail: async (mail: { subject: string; html: string }) => {
        throw Object.assign(new Error(`550 rejected: ${mail.subject} ${mail.html}`), { code: "EMESSAGE", responseCode: 550, response: mail.html });
      },
    } as never);
    const errors = [
      await sendTwoFactorCodeEmail("ada@example.test", "482913").catch((error) => error),
      await sendVerificationEmail("ada@example.test", "SECRET-TOKEN", "ada", 60).catch((error) => error),
    ];
    for (const error of errors) {
      expect(error.message).toBe("Email not sent (EMESSAGE 550)");
      expect(error.cause).toBeUndefined();
      expect(error.stack).not.toMatch(/482913|SECRET-TOKEN/);
    }
    expect(logged()).not.toMatch(/482913|SECRET-TOKEN/);
  });
});

describe("the connection", () => {
  it("sends neither the login nor the message to a server without encryption", async () => {
    const received = await listen(
      (socket) => socket.write("220 mail.test ESMTP\r\n"),
      (line, socket) => socket.write(line.startsWith("EHLO") ? "250-mail.test\r\n250 AUTH PLAIN LOGIN\r\n" : "502 not supported\r\n")
    );
    await expect(sendVerificationEmail("ada@example.test", "TOKEN", "ada", 60)).rejects.toThrow("Email not sent (ETLS");
    expect(received.some((line) => line.startsWith("EHLO"))).toBe(true);
    expect(received.join("\n")).not.toMatch(/AUTH|MAIL FROM|TOKEN/);
  });

  it.each([
    { port: "587", secure: false },
    { port: "465", secure: true },
  ])("is encrypted on port $port", async ({ port, secure }) => {
    process.env.SMTP_PORT = port;
    const sendMail = vi.fn(async () => ({}));
    const create = vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail } as never);
    await sendVerificationEmail("ada@example.test", "TOKEN", "ada", 60);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ port: Number(port), secure, requireTLS: true }));
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(countEmail).toHaveBeenCalledTimes(1);
    expect(logged()).not.toContain("TOKEN");
  });
});

it("prints the link instead of sending when SMTP isn't set up", async () => {
  for (const key of Object.keys(SMTP)) delete process.env[key];
  const create = vi.spyOn(nodemailer, "createTransport");
  await sendVerificationEmail("ada@example.test", "TOKEN", "ada", 60);
  expect(create).not.toHaveBeenCalled();
  expect(countEmail).not.toHaveBeenCalled();
  expect(logged()).toContain("/verify?token=TOKEN");
});

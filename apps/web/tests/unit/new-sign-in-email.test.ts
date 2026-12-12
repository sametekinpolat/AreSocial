import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The new-device email (#160): the device name comes from the app, so it must be escaped. */
const sendMail = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

import { sendNewSignInEmail } from "@/lib/mail";

const SMTP = { SMTP_HOST: "smtp.test", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p" };

beforeEach(() => Object.assign(process.env, SMTP));
afterEach(() => {
  for (const key of Object.keys(SMTP)) delete process.env[key];
});

describe("sendNewSignInEmail", () => {
  it("escapes the device name and links to Settings → Devices", async () => {
    await sendNewSignInEmail("maya@example.test", {
      name: `<img src=x onerror="alert(1)">`,
      platform: "IOS",
      at: new Date("2026-12-12T10:00:00Z"),
    });

    const mail = (sendMail.mock.calls[0] as unknown as [{ to: string; html: string; subject: string }])[0];
    expect(mail.to).toBe("maya@example.test");
    expect(mail.html).not.toContain("<img");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(mail.html).toContain("(iOS)");
    expect(mail.html).toContain("/settings/account#devices");
  });
});

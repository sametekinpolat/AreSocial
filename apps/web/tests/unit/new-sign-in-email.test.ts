import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The new sign-in email (#160, #266): labels come from the client, so they must be escaped. */
const sendMail = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));
vi.mock("@/lib/email-counter", () => ({ countEmail: async () => {} }));

import { sendNewSignInEmail } from "@/lib/mail";

const SMTP = { SMTP_HOST: "smtp.test", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p" };

beforeEach(() => Object.assign(process.env, SMTP));
afterEach(() => {
  for (const key of Object.keys(SMTP)) delete process.env[key];
});

const lastMail = () => (sendMail.mock.calls.at(-1) as unknown as [{ to: string; html: string; subject: string }])[0];

describe("sendNewSignInEmail", () => {
  it("escapes the device name, shows where and when, and links to Devices and \"This wasn't me\"", async () => {
    await sendNewSignInEmail("maya@example.test", {
      label: `<img src=x onerror="alert(1)">\r\nBcc: x`,
      kind: "mobile",
      at: new Date("2026-12-12T10:00:00Z"),
      origin: "Istanbul, Turkey · Turk Telekom · 88.230.10.4",
      notMeToken: "TOKEN123",
      notMeDays: 14,
    });

    const mail = lastMail();
    expect(mail.to).toBe("maya@example.test");
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.html).not.toContain("<img");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(mail.html).toContain("the AreSocial app");
    expect(mail.html).toContain("Istanbul, Turkey · Turk Telekom · 88.230.10.4");
    expect(mail.html).toContain("12 December 2026 at 13:00 (Istanbul time)");
    expect(mail.html).toContain("/settings/account#devices");
    expect(mail.html).toContain("/security/not-me?token=TOKEN123");
    expect(mail.html).toContain("14 days");
    expect(mail.html).toContain("turns off your current password");
  });

  it("names a browser sign-in", async () => {
    await sendNewSignInEmail("maya@example.test", {
      label: "Chrome on Windows",
      kind: "web",
      at: new Date("2026-12-12T10:00:00Z"),
      origin: "Unknown location",
      notMeToken: "T",
      notMeDays: 14,
    });
    expect(lastMail().subject).toBe("New sign-in from Chrome on Windows - AreSocial");
    expect(lastMail().html).toContain("a web browser");
  });
});

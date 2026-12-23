import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The emails to an account's old address when an address changes (#394). */
const sendMail = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

import { sendEmailChangedEmail, sendEmailChangeRequestedEmail } from "@/lib/mail";

const ENV = { SMTP_HOST: "smtp.test", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p", SUPPORT_EMAIL: "help@example.com" };

beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  for (const key of Object.keys(ENV)) delete process.env[key];
});

const lastMail = () => (sendMail.mock.calls.at(-1) as unknown as [{ to: string; html: string; subject: string }])[0];

describe("sendEmailChangeRequestedEmail", () => {
  it("links to \"This wasn't me\", or to a new password without a session, and escapes the address", async () => {
    await sendEmailChangeRequestedEmail("old@example.test", { kind: "contact", newEmail: "<•••@example.com" }, "TOKEN123");
    expect(lastMail()).toMatchObject({ to: "old@example.test", subject: "Someone asked to change your contact email - AreSocial" });
    expect(lastMail().html).toContain("/security/not-me?token=TOKEN123");
    expect(lastMail().html).toContain("&lt;•••@example.com");

    await sendEmailChangeRequestedEmail("old@example.test", { kind: "membership", newEmail: "a•••@example.com" }, null);
    expect(lastMail().subject).toBe("Someone asked to change your university email - AreSocial");
    expect(lastMail().html).not.toContain("not-me");
    expect(lastMail().html).toContain("/forgot-password");
  });
});

describe("sendEmailChangedEmail", () => {
  it("points to help instead of a link that no longer reaches this address", async () => {
    await sendEmailChangedEmail("old@example.test", { kind: "contact", newEmail: "n•••@example.com", contactMoved: true });
    expect(lastMail()).toMatchObject({ to: "old@example.test", subject: "Your contact email was changed - AreSocial" });
    expect(lastMail().html).toContain("mailto:help@example.com");
    expect(lastMail().html).not.toMatch(/not-me|forgot-password/);

    delete process.env.SUPPORT_EMAIL;
    await sendEmailChangedEmail("old@example.test", { kind: "membership", newEmail: "n•••@example.com", contactMoved: false });
    expect(lastMail().html).toContain("/forgot-password");
    expect(lastMail().html).not.toContain("mailto:");
  });
});

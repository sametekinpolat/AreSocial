import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What the emails say about using an address again (#413). */
const sendMail = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));
vi.mock("@/lib/email-counter", () => ({ countEmail: async () => {} }));

import { sendAccountDeletedEmail, sendSignUpAttemptEmail } from "@/lib/mail";

const SMTP = { SMTP_HOST: "smtp.test", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p" };

beforeEach(() => Object.assign(process.env, SMTP));
afterEach(() => {
  for (const key of Object.keys(SMTP)) delete process.env[key];
});

const lastMail = () => (sendMail.mock.calls.at(-1) as unknown as [{ to: string; html: string; subject: string }])[0];

describe("sendAccountDeletedEmail", () => {
  it("tells a member that the university address stays reserved, without writing an address", async () => {
    await sendAccountDeletedEmail("maya@gmail.com", true);
    expect(lastMail().to).toBe("maya@gmail.com");
    expect(lastMail().html).toContain("Your university address can't be used to open a new account");
    expect(lastMail().html).toContain("This can take years.");
    expect(lastMail().html).not.toMatch(/sign up again|@/);
  });

  it("tells an invited guest that the address works while it is invited", async () => {
    await sendAccountDeletedEmail("guest@gmail.com", false);
    expect(lastMail().html).toContain("You can sign up again with this address if it's still invited.");
    expect(lastMail().html).not.toMatch(/university|at any time/);
  });
});

describe("sendSignUpAttemptEmail", () => {
  it("is true for an active account and for a deleted one", async () => {
    await sendSignUpAttemptEmail("ali@arel.edu.tr");
    const { html, subject } = lastMail();
    expect(subject).toBe("Someone tried to sign up with your email - AreSocial");
    expect(html).toContain("It belongs to an AreSocial account, or to one that was deleted.");
    expect(html).toContain("sign in with your username or your contact address");
    expect(html).toContain("/forgot-password");
    expect(html).toContain("with your contact address");
    expect(html).not.toContain("already have an account");
  });
});

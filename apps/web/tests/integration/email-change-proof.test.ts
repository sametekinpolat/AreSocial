import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import {
  sendEmailChangedEmail,
  sendEmailChangeEmail,
  sendEmailChangeRequestedEmail,
  sendPasswordResetEmail,
  sendTwoFactorCodeEmail,
} from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { POST as contactRoute } from "@/app/api/v1/me/email/route";
import { POST as universityRoute } from "@/app/api/v1/me/university-email/route";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { emailRateLimit } from "@/lib/rate-limit";
import { confirmNotMe } from "@/lib/services/not-me";
import { checkPasswordResetToken, requestPasswordReset } from "@/lib/services/password-reset";
import {
  confirmEmailChange,
  requestEmailChange,
  requestMembershipChange,
  useUniversityAsContact as setUniversityAsContact,
} from "@/lib/services/settings";
import { sendSettingsEmailCode } from "@/lib/services/two-factor";
import { totpCode, totpStep } from "@/lib/two-factor/totp";
import { addAuthenticatorApp, expectFail, expectOk, makeUser, TEST_TOTP_SECRET } from "./factories";
import { ctx, errorCode, json, makeAppUser, PASSWORD as APP_PASSWORD, postJson, request, signInAs } from "./api-helpers";

/** Changing an address needs the owner's proof, and the old address is told (#394). */

const PASSWORD = "old-Password-for-tests-1";
const UNIVERSITY = "ada@istanbularel.edu.tr";
let ipSeq = 0;
const ip = () => `10.94.0.${(ipSeq++ % 250) + 1}`;

const makePasswordUser = async (overrides: { email?: string } = {}) =>
  makeUser({ ...overrides, passwordHash: await bcrypt.hash(PASSWORD, 4) });

/** A member whose contact address is `email`, with a proven university address. */
async function member(email: string) {
  const user = await makePasswordUser({ email });
  return prisma.user.update({ where: { id: user.id }, data: { universityEmail: UNIVERSITY, universityEmailVerifiedAt: new Date() } });
}

const changes = [
  { kind: "contact", ask: requestEmailChange, email: "new.address@example.com" },
  { kind: "membership", ask: requestMembershipChange, email: "new.address@arel.edu.tr" },
] as const;

const lastChangeToken = () => vi.mocked(sendEmailChangeEmail).mock.lastCall![1];
const code = () => totpCode(TEST_TOTP_SECRET, totpStep(Date.now()));

async function resetToken(email: string) {
  expectOk(await requestPasswordReset({ email }, ip()));
  return vi.mocked(sendPasswordResetEmail).mock.lastCall![1];
}

function expectNothingSent() {
  expect(sendEmailChangeEmail).not.toHaveBeenCalled();
  expect(sendEmailChangeRequestedEmail).not.toHaveBeenCalled();
}

describe.each(changes)("asking for a new $kind address", ({ kind, ask, email }) => {
  it("needs the password, and a wrong one doesn't use the email limit", async () => {
    const user = await member("old@example.com");
    expect(await ask(user.id, { email })).toMatchObject({ code: "INVALID", error: "Enter your password." });
    expect(await ask(user.id, { email, password: "wrong" })).toMatchObject({ code: "INVALID", error: "Your password is incorrect." });
    expectNothingSent();
    expect(await prisma.verificationToken.count()).toBe(0);

    expectOk(await ask(user.id, { email, password: PASSWORD }));
    expect(sendEmailChangeEmail).toHaveBeenCalledWith(email, expect.any(String), user.username);
  });

  it("needs a code too when 2FA is on", async () => {
    const user = await member("old@example.com");
    await addAuthenticatorApp(user);
    expectFail(await ask(user.id, { email, password: PASSWORD }), "INVALID");
    expectFail(await ask(user.id, { email, password: PASSWORD, code: "abcde12345" }), "INVALID");
    expectFail(await ask(user.id, { email, password: "wrong", code: code() }), "INVALID");
    expectNothingSent();
    expectOk(await ask(user.id, { email, password: PASSWORD, code: code() }));
  });

  it("tells an account without a password to set one first", async () => {
    const user = await makeUser({ passwordHash: null });
    expect(await ask(user.id, { email, password: "anything" })).toMatchObject({ code: "FORBIDDEN", error: "Set a password first." });
    expectNothingSent();
  });

  it("doesn't say an address is taken without the password", async () => {
    await makeUser({ email });
    const user = await makePasswordUser();
    expect(await ask(user.id, { email, password: "wrong" })).toMatchObject({ error: "Your password is incorrect." });
    expectFail(await ask(user.id, { email, password: PASSWORD }), "CONFLICT");
  });

  it("tells the current address, whose \"This wasn't me\" link cancels the change", async () => {
    const user = await member("old@example.com");
    const session = await prisma.webSession.create({
      data: { userId: user.id, signInIp: "203.0.113.50", lastIp: "203.0.113.50", userAgent: "Firefox" },
    });
    expectOk(await ask(user.id, { email, password: PASSWORD }, { kind: "web", id: session.id }));
    const [to, change, notMe] = vi.mocked(sendEmailChangeRequestedEmail).mock.lastCall!;
    expect(to).toBe("old@example.com");
    expect(change).toEqual({ kind, newEmail: `n•••@${email.split("@")[1]}` });

    expectOk(await confirmNotMe(notMe, ip()));
    expectFail(await confirmEmailChange(user.id, lastChangeToken()), "NOT_FOUND");
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ email: "old@example.com", universityEmail: UNIVERSITY });
  });

  it("says when the link can't be sent, and keeps only an earlier request (#404)", async () => {
    const user = await member("old@example.com");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failOnce = () => vi.mocked(sendEmailChangeEmail).mockRejectedValueOnce(new Error("Email not sent (ECONNECTION)"));
    const askAgain = async (address: string) => {
      await emailRateLimit.delete(`${kind === "contact" ? "email" : "membership"}-change:${user.id}`);
      return ask(user.id, { email: address, password: PASSWORD });
    };
    try {
      failOnce();
      expect(await askAgain(email)).toMatchObject({ code: "INTERNAL", error: "We couldn't send the email. Please try again in a few minutes." });
      expect(await prisma.verificationToken.count()).toBe(0);
      expect(sendEmailChangeRequestedEmail).not.toHaveBeenCalled();

      expectOk(await askAgain(email));
      const earlier = lastChangeToken();
      failOnce();
      expectFail(await askAgain(`other.${email}`), "INTERNAL");
      expect(await prisma.verificationToken.count()).toBe(1);
      expect(expectOk(await confirmEmailChange(user.id, earlier)).email).toBe(email);
    } finally {
      log.mockRestore();
    }
  });

  it("goes on when a notice can't be sent", async () => {
    const user = await member("old@example.com");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sendEmailChangeRequestedEmail).mockRejectedValueOnce(new Error("SMTP down"));
    vi.mocked(sendEmailChangedEmail).mockRejectedValueOnce(new Error("SMTP down"));
    try {
      expectOk(await ask(user.id, { email, password: PASSWORD }));
      expectOk(await confirmEmailChange(user.id, lastChangeToken()));
    } finally {
      log.mockRestore();
    }
  });
});

describe("limits", () => {
  it("counts wrong passwords, also after a right one would have worked", async () => {
    const user = await makePasswordUser();
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await requestEmailChange(user.id, { email: "x@example.com", password: "wrong" }));
    expectFail(results[0], "INVALID");
    expectFail(results[5], "RATE_LIMITED");
    expectFail(await requestEmailChange(user.id, { email: "x@example.com", password: PASSWORD }), "RATE_LIMITED");
    expectNothingSent();
  });
});

describe("an emailed code", () => {
  it("is sent to the current address and works once", async () => {
    const user = await makePasswordUser();
    await prisma.twoFactorMethod.create({ data: { userId: user.id, type: "EMAIL", confirmedAt: new Date() } });
    await prisma.user.update({ where: { id: user.id }, data: { twoFactorEnabledAt: new Date() } });
    expectOk(await sendSettingsEmailCode(user.id));
    const [to, emailed] = vi.mocked(sendTwoFactorCodeEmail).mock.lastCall!;
    expect(to).toBe(user.email);
    expectOk(await requestEmailChange(user.id, { email: "x@example.com", password: PASSWORD, code: emailed }));
    expectFail(await requestEmailChange(user.id, { email: "y@example.com", password: PASSWORD, code: emailed }), "INVALID");
  });
});

describe("once the change is done", () => {
  it("tells the old contact address and ends its reset links", async () => {
    const user = await makePasswordUser({ email: "old@example.com" });
    const old = await resetToken("old@example.com");
    expectOk(await requestEmailChange(user.id, { email: "new@example.com", password: PASSWORD }));
    expectOk(await checkPasswordResetToken(old));
    expect(sendEmailChangedEmail).not.toHaveBeenCalled();

    expectOk(await confirmEmailChange(user.id, lastChangeToken()));
    expect(sendEmailChangedEmail).toHaveBeenCalledExactlyOnceWith("old@example.com", {
      kind: "contact",
      newEmail: "n•••@example.com",
      contactMoved: true,
    });
    expectFail(await checkPasswordResetToken(old), "NOT_FOUND");
  });

  it("keeps reset links when only the university address changes", async () => {
    const user = await member("personal@example.com");
    const reset = await resetToken("personal@example.com");
    expectOk(await requestMembershipChange(user.id, { email: "ada@arel.edu.tr", password: PASSWORD }));
    expectOk(await confirmEmailChange(user.id, lastChangeToken()));
    expect(sendEmailChangedEmail).toHaveBeenCalledExactlyOnceWith("personal@example.com", {
      kind: "membership",
      newEmail: "a•••@arel.edu.tr",
      contactMoved: false,
    });
    expectOk(await checkPasswordResetToken(reset));
  });

  it("ends reset links when the contact address follows the university one", async () => {
    const user = await member(UNIVERSITY);
    const reset = await resetToken(UNIVERSITY);
    expectOk(await requestMembershipChange(user.id, { email: "ada@arel.edu.tr", password: PASSWORD }));
    expectOk(await confirmEmailChange(user.id, lastChangeToken()));
    expect(sendEmailChangedEmail).toHaveBeenCalledExactlyOnceWith(UNIVERSITY, expect.objectContaining({ kind: "membership", contactMoved: true }));
    expectFail(await checkPasswordResetToken(reset), "NOT_FOUND");
  });

  it("does the same when switching to the university address", async () => {
    const user = await member("personal@example.com");
    const reset = await resetToken("personal@example.com");
    expectOk(await setUniversityAsContact(user.id));
    expect(sendEmailChangedEmail).toHaveBeenCalledExactlyOnceWith("personal@example.com", {
      kind: "contact",
      newEmail: "a•••@istanbularel.edu.tr",
      contactMoved: true,
    });
    expectFail(await checkPasswordResetToken(reset), "NOT_FOUND");
  });
});

describe("the API", () => {
  it("asks for the proof on both routes, links the notice to the phone and keeps it signed in", async () => {
    const user = await makeAppUser();
    const { accessToken: token } = await signInAs(user);
    const contact = (body: unknown) => contactRoute(postJson("/api/v1/me/email", body, { token }), ctx());
    const university = (body: unknown) => universityRoute(postJson("/api/v1/me/university-email", body, { token }), ctx());

    expect(await errorCode(await contact({ email: "phone@example.com" }), 400)).toBe("INVALID");
    expect(await errorCode(await university({ email: "phone@arel.edu.tr" }), 400)).toBe("INVALID");
    await json(await university({ email: "phone@arel.edu.tr", password: APP_PASSWORD }), 200);
    await json(await contact({ email: "phone@example.com", password: APP_PASSWORD }), 200);
    expect(sendEmailChangeRequestedEmail).toHaveBeenLastCalledWith(user.email, expect.anything(), expect.any(String));

    expectOk(await confirmEmailChange(user.id, lastChangeToken()));
    await json(await meRoute(request("/api/v1/me", { token }), ctx()), 200);
  });
});

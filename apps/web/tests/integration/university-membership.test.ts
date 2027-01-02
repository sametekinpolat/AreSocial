import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  sendEmailChangeEmail,
  sendPasswordResetEmail,
  sendSignUpAttemptEmail,
  sendStaffVerificationEmail,
  sendVerificationEmail,
} from "@/lib/mail";
import { registerUser } from "@/lib/services/account";
import { verifySignUpWithPassword } from "@/lib/services/signup-link";
import { verifyPasswordLogin } from "@/lib/services/login";
import { requestPasswordReset, resetPassword } from "@/lib/services/password-reset";
import { createBadge } from "@/lib/services/badges";
import { requestStaffVerification } from "@/lib/services/staff-verification";
import { disconnectProvider, providerSignInError } from "@/lib/services/sign-in-methods";
import {
  confirmEmailChange,
  getAccountSettings,
  requestEmailChange,
  requestMembershipChange,
  useUniversityAsContact,
} from "@/lib/services/settings";
import { GET as configRoute } from "@/app/api/v1/config/route";
import { GET as addressesRoute, POST as addContactRoute } from "@/app/api/v1/me/email/route";
import { POST as useUniversityRoute } from "@/app/api/v1/me/email/use-university/route";
import { POST as membershipRoute } from "@/app/api/v1/me/university-email/route";
import type { EmailAddresses, MessageResponse } from "@aresocial/shared/api";
import { DEFAULT_UPLOAD_SWITCHES } from "@aresocial/shared/upload-switches";
import type { AppConfig } from "@aresocial/shared/university";
import { expectFail, expectOk, makeGlobalModerator, makeUser, AGREED } from "./factories";
import { ctx, errorCode, json, makeAppUser, PASSWORD as APP_PASSWORD, postJson, request, tokenFor } from "./api-helpers";

/**
 * University-only membership (#274), with the real domains. Sign-up, the
 * one-account-per-address rule, provider sign-in, contact and membership
 * addresses, and their API.
 */

const PASSWORD = "Strong-Password-For-Tests-9";
let ipSeq = 0;
const ip = () => `10.74.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;
const signUp = (email: string, username: string) =>
  registerUser({ email, username, password: PASSWORD, confirmPassword: PASSWORD, ...AGREED }, ip());
const lastLink = (mock: unknown) => {
  const calls = vi.mocked(mock as typeof sendEmailChangeEmail).mock.calls;
  return calls[calls.length - 1][1];
};

beforeEach(() => {
  process.env.UNIVERSITY_EMAIL_DOMAINS = "istanbularel.edu.tr,arel.edu.tr";
  process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = "arel.edu.tr";
});
afterEach(() => {
  process.env.UNIVERSITY_EMAIL_DOMAINS = "example.test,istanbularel.edu.tr,arel.edu.tr";
  delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
  delete process.env.BETA_ALLOWED_EMAILS;
});

/** A member who signed up and opened the link. */
async function member(email = "ali@istanbularel.edu.tr", username = "ali") {
  expectOk(await signUp(email, username));
  expect(await verifySignUpWithPassword(lastLink(sendVerificationEmail), PASSWORD, ip())).toMatchObject({ ok: true });
  return prisma.user.findUniqueOrThrow({ where: { username } });
}

describe("sign-up", () => {
  it("takes a university address as both the contact and the membership address, proven by the link", async () => {
    expect(await signUp("Ali@IstanbulArel.edu.tr", "ali")).toMatchObject({ ok: true, data: { email: "ali@istanbularel.edu.tr" } });
    const created = await prisma.user.findUniqueOrThrow({ where: { username: "ali" } });
    expect(created).toMatchObject({ email: "ali@istanbularel.edu.tr", universityEmail: "ali@istanbularel.edu.tr", universityEmailVerifiedAt: null });

    expect(await verifySignUpWithPassword(lastLink(sendVerificationEmail), PASSWORD, ip())).toMatchObject({ ok: true });
    const proven = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
    expect(proven.universityEmailVerifiedAt).toBeInstanceOf(Date);
    expect(proven.emailVerified).toBeInstanceOf(Date);
  });

  it("refuses other addresses, naming the domains, unless they are invited", async () => {
    expect(await signUp("ali@gmail.com", "ali")).toEqual({
      ok: false,
      code: "FORBIDDEN",
      error: "Use your university email (@istanbularel.edu.tr or @arel.edu.tr).",
    });
    expect(await prisma.user.count()).toBe(0);

    process.env.BETA_ALLOWED_EMAILS = "guest@gmail.com";
    expectOk(await signUp("guest@gmail.com", "guest"));
    expect(await prisma.user.findUniqueOrThrow({ where: { username: "guest" } })).toMatchObject({ universityEmail: null });
    // During the beta the list still filters university addresses too.
    expectFail(await signUp("ali@istanbularel.edu.tr", "ali"), "FORBIDDEN");
  });

  it("gives one university address one account, without saying so", async () => {
    const ali = await member();
    // Ali moves the contact address to a personal one; the university address stays his.
    expectOk(await requestEmailChange(ali.id, { email: "ali.personal@gmail.com", password: PASSWORD }));
    expectOk(await confirmEmailChange(ali.id, lastLink(sendEmailChangeEmail)));

    const again = await signUp("ALI@istanbularel.edu.tr", "ali_two");
    expect(again).toMatchObject({ ok: true, message: "Account created. Check your email to verify it." });
    expect(sendSignUpAttemptEmail).toHaveBeenLastCalledWith("ali@istanbularel.edu.tr");
    expect(await prisma.user.count({ where: { username: "ali_two" } })).toBe(0);
  });

  it("keeps a deleted account's university address from opening a new account", async () => {
    await prisma.deletedAccount.create({
      data: { id: crypto.randomUUID(), username: "gone", universityEmail: "gone@arel.edu.tr", reservesUsername: true },
    });
    expect(await signUp("gone@arel.edu.tr", "back_again")).toMatchObject({ ok: true });
    expect(await prisma.user.count({ where: { username: "back_again" } })).toBe(0);
    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });
});

describe("a password reset (#405)", () => {
  const NEW_PASSWORD = APP_PASSWORD;
  const DAY = 86_400_000;
  const dates = (username: string) =>
    prisma.user.findUniqueOrThrow({ where: { username }, select: { emailVerified: true, universityEmailVerifiedAt: true } });
  const resetLink = async (email: string) => {
    expectOk(await requestPasswordReset({ email }, ip()));
    return lastLink(sendPasswordResetEmail);
  };
  const reset = async (email: string, password = NEW_PASSWORD) =>
    resetPassword(await resetLink(email), { password, confirm: password });

  it("confirms both addresses of an unopened sign-up, which can then move to a personal email and back", async () => {
    const email = "elif@istanbularel.edu.tr";
    expectOk(await signUp(email, "elif"));
    expect(await dates("elif")).toEqual({ emailVerified: null, universityEmailVerifiedAt: null });

    expectOk(await reset(email));
    const { emailVerified, universityEmailVerifiedAt } = await dates("elif");
    expect(emailVerified).toBeInstanceOf(Date);
    expect(universityEmailVerifiedAt).toEqual(emailVerified);

    // What the web's Settings and the app read.
    const { id } = await prisma.user.findUniqueOrThrow({ where: { username: "elif" } });
    expect(await getAccountSettings(id)).toMatchObject({ emailVerified, universityEmailVerifiedAt });
    const token = await tokenFor({ email });
    expect(await json<EmailAddresses>(await addressesRoute(request("/api/v1/me/email", { token }), ctx()), 200)).toMatchObject({
      universityEmailVerified: true,
      contactIsUniversity: true,
    });

    expectOk(await requestEmailChange(id, { email: "elif.personal@gmail.com", password: NEW_PASSWORD }));
    expectOk(await confirmEmailChange(id, lastLink(sendEmailChangeEmail)));
    expect(await getAccountSettings(id)).toMatchObject({ email: "elif.personal@gmail.com", contactIsUniversity: false });
    expectOk(await useUniversityAsContact(id));
    expect(await getAccountSettings(id)).toMatchObject({ email, contactIsUniversity: true });
  });

  it("matches the two addresses whatever their case", async () => {
    const user = await makeUser({ email: "case@istanbularel.edu.tr", username: "case_user" });
    await prisma.user.update({ where: { id: user.id }, data: { universityEmail: "Case@IstanbulArel.edu.tr" } });
    expectOk(await reset("case@istanbularel.edu.tr"));
    expect((await dates("case_user")).universityEmailVerifiedAt).toBeInstanceOf(Date);
  });

  it("sent to a personal address doesn't confirm an unproven university address", async () => {
    const user = await makeUser({ email: "deniz@gmail.com", username: "deniz" });
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: null, universityEmail: "deniz@istanbularel.edu.tr" } });
    expectOk(await reset("deniz@gmail.com"));
    const after = await dates("deniz");
    expect(after.emailVerified).toBeInstanceOf(Date);
    expect(after.universityEmailVerifiedAt).toBeNull();
  });

  it("changes neither date of a verified account", async () => {
    const { id, email } = await member();
    const before = { emailVerified: new Date(Date.now() - 2 * DAY), universityEmailVerifiedAt: new Date(Date.now() - 3 * DAY) };
    await prisma.user.update({ where: { id }, data: before });
    expectOk(await reset(email!));
    expect(await dates("ali")).toEqual(before);
  });

  it("still works for an invited account without a university address", async () => {
    process.env.BETA_ALLOWED_EMAILS = "guest@gmail.com";
    expectOk(await signUp("guest@gmail.com", "guest"));
    expectOk(await reset("guest@gmail.com"));
    const after = await dates("guest");
    expect(after.emailVerified).toBeInstanceOf(Date);
    expect(after.universityEmailVerifiedAt).toBeNull();
  });

  it("confirms nothing when it fails", async () => {
    const email = "weak@istanbularel.edu.tr";
    const unproven = { emailVerified: null, universityEmailVerifiedAt: null };
    expectOk(await signUp(email, "weak_one"));
    const link = await resetLink(email);
    const attempt = (password: string, confirm = password) => resetPassword(link, { password, confirm });

    expectFail(await attempt("password123"), "INVALID");
    expectFail(await attempt(NEW_PASSWORD, "something-else-entirely"), "INVALID");
    expect(await dates("weak_one")).toEqual(unproven);

    await prisma.verificationToken.updateMany({ data: { expires: new Date(Date.now() - 1000) } });
    expectFail(await attempt(NEW_PASSWORD), "INVALID");
    expect(await dates("weak_one")).toEqual(unproven);
  });
});

describe("provider sign-in", () => {
  it("creates nothing for an unlinked provider account, and goes ahead when linked", async () => {
    const ali = await member();
    const github = { provider: "github", providerAccountId: "12345" };

    // Connecting one while signed in: connect-provider.test.ts (#392).
    const signedOut = { ...github, session: { status: "none" }, connectProof: undefined } as const;
    expect(await providerSignInError(signedOut)).toBe("OAuthNotLinked");
    await prisma.account.create({ data: { userId: ali.id, type: "oauth", ...github } });
    expect(await providerSignInError(signedOut)).toBeNull();
  });

  it("removes a provider only while another way in remains", async () => {
    const user = await makeUser({ email: "oauth@istanbularel.edu.tr" });
    await prisma.account.create({ data: { userId: user.id, type: "oauth", provider: "github", providerAccountId: "1" } });
    expectFail(await disconnectProvider(user.id, "github"), "CONFLICT");

    await prisma.account.create({ data: { userId: user.id, type: "oauth", provider: "microsoft-entra-id", providerAccountId: "2" } });
    expectOk(await disconnectProvider(user.id, "github"));
  });
});

describe("contact address", () => {
  it("moves sign-in and emails to a verified personal address, and back to the university one", async () => {
    const ali = await member();
    expect(await getAccountSettings(ali.id)).toMatchObject({ contactIsUniversity: true, onlyUniversityEmail: true });

    expectOk(await requestEmailChange(ali.id, { email: "ali.personal@gmail.com", password: PASSWORD }));
    expect(sendEmailChangeEmail).toHaveBeenLastCalledWith("ali.personal@gmail.com", expect.any(String), "ali");
    expect(expectOk(await confirmEmailChange(ali.id, lastLink(sendEmailChangeEmail)))).toEqual({ email: "ali.personal@gmail.com", kind: "contact" });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: ali.id } })).toMatchObject({
      email: "ali.personal@gmail.com",
      universityEmail: "ali@istanbularel.edu.tr",
    });
    expect(await getAccountSettings(ali.id)).toMatchObject({ contactIsUniversity: false, onlyUniversityEmail: false });

    // Signs in with the username or the contact address; resets go there.
    expect((await verifyPasswordLogin("ali", PASSWORD, ip())).ok).toBe(true);
    expect((await verifyPasswordLogin("ali.personal@gmail.com", PASSWORD, ip())).ok).toBe(true);
    expectOk(await requestPasswordReset({ email: "ali.personal@gmail.com" }, ip()));
    expect(vi.mocked(sendPasswordResetEmail).mock.calls.at(-1)?.[0]).toBe("ali.personal@gmail.com");

    expectOk(await useUniversityAsContact(ali.id));
    expect(await prisma.user.findUniqueOrThrow({ where: { id: ali.id } })).toMatchObject({ email: "ali@istanbularel.edu.tr" });
    expectFail(await useUniversityAsContact(ali.id), "CONFLICT");
  });

  it("isn't a university address: that is the membership address's job", async () => {
    const ali = await member();
    expectFail(await requestEmailChange(ali.id, { email: "other@arel.edu.tr", password: PASSWORD }), "INVALID");
    expect(sendEmailChangeEmail).not.toHaveBeenCalled();
  });

  it("doesn't count as the reminder's way back in when a provider is linked", async () => {
    const ali = await member();
    await prisma.account.create({ data: { userId: ali.id, type: "oauth", provider: "github", providerAccountId: "9" } });
    expect(await getAccountSettings(ali.id)).toMatchObject({ onlyUniversityEmail: false });
  });
});

describe("membership address", () => {
  it("changes only to another university address, proven again; the contact address follows it", async () => {
    const ali = await member();
    expectFail(await requestMembershipChange(ali.id, { email: "ali@gmail.com", password: PASSWORD }), "INVALID");
    expectOk(await requestMembershipChange(ali.id, { email: "ali.hoca@arel.edu.tr", password: PASSWORD }));
    expect(await getAccountSettings(ali.id)).toMatchObject({ pendingUniversityEmail: "ali.hoca@arel.edu.tr" });
    // Nothing changes before the link is confirmed.
    expect(await prisma.user.findUniqueOrThrow({ where: { id: ali.id } })).toMatchObject({ universityEmail: "ali@istanbularel.edu.tr" });

    expect(expectOk(await confirmEmailChange(ali.id, lastLink(sendEmailChangeEmail)))).toEqual({ email: "ali.hoca@arel.edu.tr", kind: "membership" });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: ali.id } })).toMatchObject({
      universityEmail: "ali.hoca@arel.edu.tr",
      email: "ali.hoca@arel.edu.tr",
    });
  });

  it("leaves a personal contact address where it is", async () => {
    const ali = await member();
    expectOk(await requestEmailChange(ali.id, { email: "ali.personal@gmail.com", password: PASSWORD }));
    expectOk(await confirmEmailChange(ali.id, lastLink(sendEmailChangeEmail)));
    expectOk(await requestMembershipChange(ali.id, { email: "ali.hoca@arel.edu.tr", password: PASSWORD }));
    expectOk(await confirmEmailChange(ali.id, lastLink(sendEmailChangeEmail)));
    expect(await prisma.user.findUniqueOrThrow({ where: { id: ali.id } })).toMatchObject({
      universityEmail: "ali.hoca@arel.edu.tr",
      email: "ali.personal@gmail.com",
    });
  });

  it("refuses an address another account holds, without naming it", async () => {
    await member("veli@istanbularel.edu.tr", "veli");
    const ali = await member();
    expect(await requestMembershipChange(ali.id, { email: "Veli@istanbularel.edu.tr", password: PASSWORD })).toEqual({
      ok: false,
      code: "CONFLICT",
      error: "That university email can't be used for this account.",
    });
  });

  it("lets staff skip the staff link: the proven address is enough (#138)", async () => {
    const mod = await makeUser();
    await makeGlobalModerator(mod);
    const { badgeId } = expectOk(
      await createBadge(mod.id, { name: "Lecturer", description: "Verified staff.", icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" })
    );
    const hoca = await member("hoca@arel.edu.tr", "hoca");
    expectOk(await requestEmailChange(hoca.id, { email: "hoca.home@gmail.com", password: PASSWORD }));
    expectOk(await confirmEmailChange(hoca.id, lastLink(sendEmailChangeEmail)));

    expect(expectOk(await requestStaffVerification(hoca.id, { badgeId, email: "hoca@arel.edu.tr" })).granted).toBe(true);
    expect(sendStaffVerificationEmail).not.toHaveBeenCalled();
  });
});

describe("API", () => {
  it("serves the domains publicly for the live sign-up check", async () => {
    expect(await json<AppConfig>(await configRoute(request("/api/v1/config"), ctx()), 200)).toEqual({
      universityEmailDomains: ["istanbularel.edu.tr", "arel.edu.tr"],
      staffEmailDomains: ["arel.edu.tr"],
      // The upload switches (#331), at their defaults here.
      uploads: DEFAULT_UPLOAD_SWITCHES,
      supportEmail: null,
      builds: {},
      signInProviders: [],
    });
  });

  it("names the providers whose keys are set, and only those (#165)", async () => {
    const providers = async () => (await json<AppConfig>(await configRoute(request("/api/v1/config"), ctx()), 200)).signInProviders;
    const github = { id: "github", label: "GitHub" };
    try {
      vi.stubEnv("AUTH_GITHUB_ID", "id");
      vi.stubEnv("AUTH_GITHUB_SECRET", "secret");
      vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_ID", "id");
      vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_SECRET", "");
      expect(await providers()).toEqual([github]);

      vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_SECRET", "secret");
      expect(await providers()).toEqual([github, { id: "microsoft-entra-id", label: "Microsoft" }]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("serves the support address when there is one (#350)", async () => {
    process.env.SUPPORT_EMAIL = "help@example.com";
    try {
      const config = await json<AppConfig>(await configRoute(request("/api/v1/config"), ctx()), 200);
      expect(config.supportEmail).toBe("help@example.com");
    } finally {
      delete process.env.SUPPORT_EMAIL;
    }
  });

  it("shows and changes the account's addresses", async () => {
    const user = await makeAppUser({ email: "app@istanbularel.edu.tr" });
    await prisma.user.update({
      where: { id: user.id },
      data: { universityEmail: "app@istanbularel.edu.tr", universityEmailVerifiedAt: new Date() },
    });
    const token = await tokenFor(user);
    const addresses = () => addressesRoute(request("/api/v1/me/email", { token }), ctx());

    expect(await json<EmailAddresses>(await addresses(), 200)).toEqual({
      email: "app@istanbularel.edu.tr",
      universityEmail: "app@istanbularel.edu.tr",
      universityEmailVerified: true,
      pendingEmail: null,
      pendingUniversityEmail: null,
      contactIsUniversity: true,
      onlyUniversityEmail: true,
    });

    await json<MessageResponse>(await addContactRoute(postJson("/api/v1/me/email", { email: "app.me@gmail.com", password: APP_PASSWORD }, { token }), ctx()), 200);
    expect(await json<EmailAddresses>(await addresses(), 200)).toMatchObject({ pendingEmail: "app.me@gmail.com" });
    expectOk(await confirmEmailChange(user.id, lastLink(sendEmailChangeEmail)));

    expect(
      await json<EmailAddresses>(await useUniversityRoute(postJson("/api/v1/me/email/use-university", {}, { token }), ctx()), 200)
    ).toMatchObject({ email: "app@istanbularel.edu.tr", contactIsUniversity: true });

    expect(
      await errorCode(await membershipRoute(postJson("/api/v1/me/university-email", { email: "app@gmail.com" }, { token }), ctx()), 400)
    ).toBe("INVALID");
    expect(await errorCode(await addressesRoute(request("/api/v1/me/email"), ctx()), 401)).toBe("UNAUTHORIZED");
  });
});

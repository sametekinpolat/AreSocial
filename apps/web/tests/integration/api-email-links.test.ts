import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ConfirmEmailResponse,
  EmailLinkResponse,
  MessageResponse,
  PasswordResetLinkResponse,
  SignUpLinkResponse,
  StaffConfirmedResponse,
  VerificationSentResponse,
  VerifyEmailResponse,
} from "@aresocial/shared/api";
import { prisma } from "@/lib/prisma";
import { sendEmailChangeEmail, sendPasswordResetEmail, sendStaffVerificationEmail, sendVerificationEmail } from "@/lib/mail";
import { createBadge } from "@/lib/services/badges";
import { requestPasswordReset } from "@/lib/services/password-reset";
import { requestEmailChange } from "@/lib/services/settings";
import { requestStaffVerification } from "@/lib/services/staff-verification";
import { POST as registerRoute } from "@/app/api/v1/auth/register/route";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import { POST as verifyEmailRoute } from "@/app/api/v1/auth/verify-email/route";
import { POST as checkSignUpRoute } from "@/app/api/v1/auth/verify-email/check/route";
import { POST as refuseSignUpRoute } from "@/app/api/v1/auth/verify-email/refuse/route";
import { GET as checkResetRoute, POST as resetRoute } from "@/app/api/v1/auth/reset-password/route";
import { GET as checkEmailRoute, POST as confirmEmailRoute } from "@/app/api/v1/auth/confirm-email/route";
import { POST as refuseEmailRoute } from "@/app/api/v1/auth/confirm-email/refuse/route";
import { GET as checkStaffRoute, POST as verifyStaffRoute } from "@/app/api/v1/auth/verify-staff/route";
import { POST as refuseStaffRoute } from "@/app/api/v1/auth/verify-staff/refuse/route";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { ctx, errorCode, json, makeAppUser, PASSWORD, postJson, request, tokenFor } from "./api-helpers";
import { expectOk, makeGlobalModerator, makeUser, AGREED } from "./factories";

/** Email links opened in the app (#272): each wraps the same service as the web's page. */

const STRONG = "correct-Horse-battery-staple-91";
const lastToken = (send: (...args: never[]) => unknown, index = 1) => vi.mocked(send).mock.lastCall![index] as unknown as string;
const login = (identifier: string, password: string) =>
  loginRoute(postJson("/api/v1/auth/login", { identifier, password, deviceName: "Phone", platform: "android" }));

describe("POST /api/v1/auth/verify-email", () => {
  it("shows the account, then verifies it with its password, so it can sign in (#397)", async () => {
    await json<VerificationSentResponse>(
      await registerRoute(postJson("/api/v1/auth/register", { email: "ada@example.test", username: "ada", password: STRONG, confirmPassword: STRONG, ...AGREED }), ctx()),
      201
    );
    const token = lastToken(sendVerificationEmail);
    expect(await errorCode(await login("ada", STRONG), 403)).toBe("EMAIL_NOT_VERIFIED");

    const check = async () => json<SignUpLinkResponse>(await checkSignUpRoute(postJson("/api/v1/auth/verify-email/check", { token }), ctx()), 200);
    expect(await check()).toEqual({ username: "ada", verified: false, sameDevice: false });
    // Checking changed nothing; neither does the token alone, as older apps send it.
    const verify = (body: object) => verifyEmailRoute(postJson("/api/v1/auth/verify-email", { token, ...body }), ctx());
    expect(await errorCode(await verify({}), 400)).toBe("INVALID");
    expect(await errorCode(await verify({ password: "not-the-password" }), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await login("ada", STRONG), 403)).toBe("EMAIL_NOT_VERIFIED");

    const verified = await json<VerifyEmailResponse>(await verify({ password: STRONG }), 200);
    expect(verified).toEqual({ status: "verified", email: "ada@example.test", message: expect.stringMatching(/verified/) });
    expect((await check()).verified).toBe(true);
    await json(await login("ada", STRONG), 200);
  });

  it("refuses a missing or unknown token", async () => {
    expect(await errorCode(await verifyEmailRoute(postJson("/api/v1/auth/verify-email", {}), ctx()), 400)).toBe("INVALID");
    expect(await errorCode(await verifyEmailRoute(postJson("/api/v1/auth/verify-email", { token: "nope" }), ctx()), 400)).toBe("INVALID");
  });
});

describe("POST /api/v1/auth/verify-email/refuse (#397)", () => {
  it("deletes the unverified sign-up, once", async () => {
    await json(
      await registerRoute(postJson("/api/v1/auth/register", { email: "ada@example.test", username: "ada", password: STRONG, confirmPassword: STRONG, ...AGREED }), ctx()),
      201
    );
    const refuse = () => refuseSignUpRoute(postJson("/api/v1/auth/verify-email/refuse", { token: lastToken(sendVerificationEmail) }), ctx());
    await json<MessageResponse>(await refuse(), 200);
    expect(await prisma.user.count()).toBe(0);
    expect(await errorCode(await refuse(), 400)).toBe("INVALID");
  });
});

describe("/api/v1/auth/reset-password", () => {
  it("checks the link without using it, then resets the password and ends every session", async () => {
    const user = await makeAppUser();
    const session = await tokenFor(user);
    expectOk(await requestPasswordReset({ email: user.email }, "10.272.0.1"));
    const token = lastToken(sendPasswordResetEmail);

    const check = () => checkResetRoute(request("/api/v1/auth/reset-password", { query: { token } }), ctx());
    const link = await json<PasswordResetLinkResponse>(await check(), 200);
    expect(link).toMatchObject({ email: user.email, username: user.username });
    await json(await check(), 200);

    expect(
      await errorCode(await resetRoute(postJson("/api/v1/auth/reset-password", { token, password: STRONG, confirm: "different" }), ctx()), 400)
    ).toBe("INVALID");
    await json<MessageResponse>(await resetRoute(postJson("/api/v1/auth/reset-password", { token, password: STRONG, confirm: STRONG }), ctx()), 200);

    expect(await errorCode(await meRoute(request("/api/v1/me", { token: session }), ctx()), 401)).toBe("UNAUTHORIZED");
    await json(await login(user.username!, STRONG), 200);
    expect(await errorCode(await check(), 404)).toBe("NOT_FOUND");
  });
});

describe("/api/v1/auth/confirm-email", () => {
  it("shows the change to anyone with the link, and applies it once for the account that asked", async () => {
    const user = await makeAppUser();
    expectOk(await requestEmailChange(user.id, { email: "new@example.test", password: PASSWORD }));
    const token = lastToken(sendEmailChangeEmail);
    const mine = await tokenFor(user);
    const theirs = await tokenFor(await makeAppUser());
    const check = (as?: string) => checkEmailRoute(request("/api/v1/auth/confirm-email", { query: { token }, token: as }), ctx());
    const confirm = (as?: string) => confirmEmailRoute(postJson("/api/v1/auth/confirm-email", { token }, { token: as }), ctx());

    const link = { kind: "contact", username: user.username, email: "new@example.test" };
    expect(await json<EmailLinkResponse>(await check(), 200)).toEqual({ ...link, yours: false });
    expect(await json<EmailLinkResponse>(await check(theirs), 200)).toEqual({ ...link, yours: false });
    expect(await json<EmailLinkResponse>(await check(mine), 200)).toEqual({ ...link, yours: true });

    // Older apps send no sign-in here: the answer says what to do instead.
    const signedOut = await confirm();
    expect(signedOut.status).toBe(401);
    expect((await signedOut.json()).error.message).toMatch(/update the app or open the link in your browser/);
    expect(await errorCode(await confirm(theirs), 403)).toBe("FORBIDDEN");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).email).toBe(user.email);

    const done = await json<ConfirmEmailResponse>(await confirm(mine), 200);
    expect(done).toMatchObject({ email: "new@example.test", kind: "contact" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).email).toBe("new@example.test");
    expect(await errorCode(await confirm(mine), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await check(mine), 404)).toBe("NOT_FOUND");
  });

  it("is refused signed out, once", async () => {
    const user = await makeAppUser();
    expectOk(await requestEmailChange(user.id, { email: "new@example.test", password: PASSWORD }));
    const token = lastToken(sendEmailChangeEmail);
    const refuse = () => refuseEmailRoute(postJson("/api/v1/auth/confirm-email/refuse", { token }), ctx());
    await json<MessageResponse>(await refuse(), 200);
    expect(await errorCode(await refuse(), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await confirmEmailRoute(postJson("/api/v1/auth/confirm-email", { token }, { token: await tokenFor(user) }), ctx()), 404)).toBe("NOT_FOUND");
  });
});

describe("/api/v1/auth/verify-staff", () => {
  beforeEach(() => {
    process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = "uni.edu.tr";
  });
  afterEach(() => {
    delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
  });

  it("grants the title the link was sent for", async () => {
    const mod = await makeUser();
    await makeGlobalModerator(mod);
    const { badgeId } = expectOk(
      await createBadge(mod.id, { name: "Lecturer", description: "Staff.", icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" })
    );
    const user = await makeAppUser();
    const mine = await tokenFor(user);
    expectOk(await requestStaffVerification(user.id, { badgeId, email: "ada@uni.edu.tr" }));
    const token = lastToken(sendStaffVerificationEmail);
    const confirm = (as?: string) => verifyStaffRoute(postJson("/api/v1/auth/verify-staff", { token }, { token: as }), ctx());

    const shown = await checkStaffRoute(request("/api/v1/auth/verify-staff", { query: { token } }), ctx());
    expect(await json<EmailLinkResponse>(shown, 200)).toEqual({
      kind: "staff",
      username: user.username,
      email: "ada@uni.edu.tr",
      title: "Lecturer",
      yours: false,
    });
    expect(await errorCode(await confirm(), 401)).toBe("UNAUTHORIZED");
    expect(await errorCode(await confirm(await tokenFor(await makeAppUser())), 403)).toBe("FORBIDDEN");
    expect(await prisma.userBadge.count({ where: { badgeId } })).toBe(0);

    const granted = await json<StaffConfirmedResponse>(await confirm(mine), 200);
    expect(granted.title).toBe("Lecturer");
    expect(await prisma.userBadge.count({ where: { userId: user.id, badgeId } })).toBe(1);
    expect(await errorCode(await confirm(mine), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await refuseStaffRoute(postJson("/api/v1/auth/verify-staff/refuse", { token }), ctx()), 404)).toBe("NOT_FOUND");
  });
});

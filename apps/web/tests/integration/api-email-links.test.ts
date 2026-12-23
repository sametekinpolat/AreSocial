import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ConfirmEmailResponse,
  MessageResponse,
  PasswordResetLinkResponse,
  StaffConfirmedResponse,
  VerificationSentResponse,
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
import { GET as checkResetRoute, POST as resetRoute } from "@/app/api/v1/auth/reset-password/route";
import { POST as confirmEmailRoute } from "@/app/api/v1/auth/confirm-email/route";
import { POST as verifyStaffRoute } from "@/app/api/v1/auth/verify-staff/route";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { ctx, errorCode, json, makeAppUser, PASSWORD, postJson, request, tokenFor } from "./api-helpers";
import { expectOk, makeGlobalModerator, makeUser, AGREED } from "./factories";

/** Email links opened in the app (#272): each wraps the same service as the web's page. */

const STRONG = "correct-Horse-battery-staple-91";
const lastToken = (send: (...args: never[]) => unknown, index = 1) => vi.mocked(send).mock.lastCall![index] as unknown as string;
const login = (identifier: string, password: string) =>
  loginRoute(postJson("/api/v1/auth/login", { identifier, password, deviceName: "Phone", platform: "android" }));

describe("POST /api/v1/auth/verify-email", () => {
  it("verifies a new account once, so it can sign in", async () => {
    await json<VerificationSentResponse>(
      await registerRoute(postJson("/api/v1/auth/register", { email: "ada@example.test", username: "ada", password: STRONG, confirmPassword: STRONG, ...AGREED }), ctx()),
      201
    );
    const token = lastToken(sendVerificationEmail);
    expect(await errorCode(await login("ada", STRONG), 403)).toBe("EMAIL_NOT_VERIFIED");

    const verified = await json<MessageResponse>(await verifyEmailRoute(postJson("/api/v1/auth/verify-email", { token }), ctx()), 200);
    expect(verified.message).toMatch(/verified/);
    await json(await login("ada", STRONG), 200);
  });

  it("refuses a missing or unknown token", async () => {
    expect(await errorCode(await verifyEmailRoute(postJson("/api/v1/auth/verify-email", {}), ctx()), 400)).toBe("INVALID");
    expect(await errorCode(await verifyEmailRoute(postJson("/api/v1/auth/verify-email", { token: "nope" }), ctx()), 400)).toBe("INVALID");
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

describe("POST /api/v1/auth/confirm-email", () => {
  it("applies an email change signed out, once", async () => {
    const user = await makeAppUser();
    expectOk(await requestEmailChange(user.id, { email: "new@example.test", password: PASSWORD }));
    const token = lastToken(sendEmailChangeEmail);
    const confirm = () => confirmEmailRoute(postJson("/api/v1/auth/confirm-email", { token }), ctx());

    const done = await json<ConfirmEmailResponse>(await confirm(), 200);
    expect(done).toMatchObject({ email: "new@example.test", kind: "contact" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).email).toBe("new@example.test");
    expect(await errorCode(await confirm(), 404)).toBe("NOT_FOUND");
  });
});

describe("POST /api/v1/auth/verify-staff", () => {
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
    const user = await makeUser();
    expectOk(await requestStaffVerification(user.id, { badgeId, email: "ada@uni.edu.tr" }));
    const token = lastToken(sendStaffVerificationEmail);

    const granted = await json<StaffConfirmedResponse>(await verifyStaffRoute(postJson("/api/v1/auth/verify-staff", { token }), ctx()), 200);
    expect(granted.title).toBe("Lecturer");
    expect(await prisma.userBadge.count({ where: { userId: user.id, badgeId } })).toBe(1);
    expect(await errorCode(await verifyStaffRoute(postJson("/api/v1/auth/verify-staff", { token }), ctx()), 404)).toBe("NOT_FOUND");
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MobileSignedIn, VerificationSentResponse, VerificationStatusResponse, VerifyEmailResponse } from "@aresocial/shared/api";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/mail";
import { hashEmailToken } from "@/lib/tokens";
import { registerUser } from "@/lib/services/account";
import { verifySignUpWithPassword } from "@/lib/services/signup-link";
import { newSignupProof, SIGNUP_PROOF_COOKIE, signupProofStatus } from "@/lib/services/signup-proof";
import { POST as registerRoute } from "@/app/api/v1/auth/register/route";
import { POST as statusRoute } from "@/app/api/v1/auth/verification-status/route";
import { POST as verifyEmailRoute } from "@/app/api/v1/auth/verify-email/route";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { GET as webStatusRoute } from "@/app/(auth)/verify/status/route";
import { ctx, errorCode, json, postJson, request } from "./api-helpers";
import { makeUser, AGREED } from "./factories";

/** A waiting "check your email" page notices the email being verified (#306). */

const browser = vi.hoisted(() => ({ cookie: undefined as string | undefined, userId: null as string | null }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name === "aresocial-signup-proof" && browser.cookie ? { value: browser.cookie } : undefined) }),
}));
vi.mock("@/auth", () => ({ auth: async () => (browser.userId ? { user: { id: browser.userId } } : null) }));
vi.mock("@/lib/request-ip", async (original) => ({ ...(await original<object>()), getRequestIp: async () => "10.306.0.1" }));

const STRONG = "correct-Horse-battery-staple-91";
let ipSeq = 0;
const ip = () => `10.36.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;
const lastLink = () => vi.mocked(sendVerificationEmail).mock.lastCall![1];

async function register(email = "ada@example.test", username = "ada") {
  const proof = newSignupProof();
  const result = await registerUser({ email, username, password: STRONG, confirmPassword: STRONG, ...AGREED }, ip(), { signupProof: proof });
  expect(result.ok).toBe(true);
  return { proof, token: lastLink() };
}

const registerInApp = async (email = "ada@example.test", username = "ada") => {
  const sent = await json<VerificationSentResponse>(
    await registerRoute(postJson("/api/v1/auth/register", { email, username, password: STRONG, confirmPassword: STRONG, ...AGREED }), ctx()),
    201
  );
  return { proof: sent.signupProof!, token: lastLink() };
};

const appStatus = async (proof: string) =>
  json<VerificationStatusResponse>(await statusRoute(postJson("/api/v1/auth/verification-status", { proof }), ctx()), 200);

const webStatus = async () => {
  const response = await webStatusRoute();
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  return json<VerificationStatusResponse>(response, 200);
};

beforeEach(() => {
  browser.cookie = undefined;
  browser.userId = null;
});

describe("signupProofStatus", () => {
  it("answers verified, with the email, only to the proof's holder once the email is verified", async () => {
    const { proof, token } = await register();
    expect(await signupProofStatus(proof)).toEqual({ status: "pending" });
    await verifySignUpWithPassword(token, STRONG, ip());
    expect(await signupProofStatus(proof)).toEqual({ status: "verified", email: "ada@example.test" });
  });

  it("answers pending, like a waiting sign-up, for a missing, wrong, expired or foreign value", async () => {
    const { proof, token } = await register();
    await verifySignUpWithPassword(token, STRONG, ip());
    expect(await signupProofStatus(undefined)).toEqual({ status: "pending" });
    expect(await signupProofStatus("")).toEqual({ status: "pending" });
    expect(await signupProofStatus(newSignupProof())).toEqual({ status: "pending" });
    // The emailed token is not a proof.
    expect(await signupProofStatus(token)).toEqual({ status: "pending" });
    await prisma.verificationToken.update({ where: { token: hashEmailToken(proof) }, data: { expires: new Date(Date.now() - 1000) } });
    expect(await signupProofStatus(proof)).toEqual({ status: "pending" });
  });
});

describe("GET /verify/status (web)", () => {
  it("reads the proof cookie: pending, then verified when it was verified elsewhere", async () => {
    const { proof, token } = await register();
    browser.cookie = proof;
    expect(await webStatus()).toEqual({ status: "pending" });
    await verifySignUpWithPassword(token, STRONG, ip());
    expect(await webStatus()).toEqual({ status: "verified", email: "ada@example.test" });
  });

  it("answers signed-in once another tab of this browser signed in from the link", async () => {
    const user = await makeUser();
    browser.userId = user.id;
    expect(await webStatus()).toEqual({ status: "signed-in" });
  });

  it("reveals nothing without the cookie or with a wrong one", async () => {
    const { token } = await register();
    await verifySignUpWithPassword(token, STRONG, ip());
    expect(await webStatus()).toEqual({ status: "pending" });
    browser.cookie = newSignupProof();
    expect(await webStatus()).toEqual({ status: "pending" });
  });

  it("uses the cookie the sign-up already sets", () => {
    expect(SIGNUP_PROOF_COOKIE).toBe("aresocial-signup-proof");
  });
});

describe("the app's sign-up proof (#306)", () => {
  it("register gives a proof, also for an address that already has an account", async () => {
    const { proof } = await registerInApp();
    expect(proof).toMatch(/^[\w-]{43}$/);

    await makeUser({ email: "taken@example.test", username: "taken" });
    const again = await registerInApp("taken@example.test", "someone");
    expect(again.proof).toMatch(/^[\w-]{43}$/);
    expect(await appStatus(again.proof)).toEqual({ status: "pending" });
  });

  it("POST /auth/verification-status: pending, then verified; a wrong proof stays pending", async () => {
    const { proof, token } = await registerInApp();
    expect(await appStatus(proof)).toEqual({ status: "pending" });
    await json(await verifyEmailRoute(postJson("/api/v1/auth/verify-email", { token, password: STRONG }), ctx()), 200);
    expect(await appStatus(proof)).toEqual({ status: "verified", email: "ada@example.test" });
    expect(await appStatus(newSignupProof())).toEqual({ status: "pending" });
    expect(await errorCode(await statusRoute(postJson("/api/v1/auth/verification-status", {}), ctx()), 400)).toBe("INVALID");
  });

  it("link + this phone's proof: verifies and signs in at once", async () => {
    const { proof, token } = await registerInApp();
    const result = await json<VerifyEmailResponse>(
      await verifyEmailRoute(postJson("/api/v1/auth/verify-email", { token, proof, deviceName: "Pixel 8", platform: "android" }), ctx()),
      200
    );
    expect(result.status).toBe("signed_in");
    const signedIn = result as MobileSignedIn;
    expect(signedIn.user.username).toBe("ada");
    expect(signedIn.onboarding.complete).toBe(true);

    const me = await json<{ user: { username: string } }>(await meRoute(request("/api/v1/me", { token: signedIn.accessToken }), ctx()), 200);
    expect(me.user.username).toBe("ada");
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } });
    expect(user.emailVerified).toBeInstanceOf(Date);
    expect(await prisma.mobileSession.count({ where: { userId: user.id, deviceName: "Pixel 8" } })).toBe(1);
  });

  it("does nothing with the link alone (#397), another sign-up's proof, or without the device", async () => {
    const ada = await registerInApp();
    const bob = await registerInApp("bob@example.test", "bob");

    const refused = async (body: object) =>
      expect(await errorCode(await verifyEmailRoute(postJson("/api/v1/auth/verify-email", body), ctx()), 400)).toBe("INVALID");
    await refused({ token: ada.token });
    await refused({ token: ada.token, proof: bob.proof, deviceName: "Pixel 8", platform: "android" });
    await refused({ token: bob.token, proof: bob.proof });
    expect(await prisma.user.count({ where: { emailVerified: { not: null } } })).toBe(0);
    expect(await prisma.mobileSession.count()).toBe(0);
  });
});

import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/mail";
import { hashEmailToken } from "@/lib/tokens";
import { registerUser, resendVerificationEmail, verifyEmailToken } from "@/lib/services/account";
import { newSignupProof, signInAfterVerification } from "@/lib/services/signup-proof";
import { makeUser, AGREED } from "./factories";

/** Continue into the app after verifying email (#155). */

const STRONG = "correct-Horse-battery-staple-91";
let ipSeq = 0;
const ip = () => `10.1.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

async function registerWithProof(email = "ada@example.test", username = "ada") {
  const proof = newSignupProof();
  const result = await registerUser({ email, username, password: STRONG, confirmPassword: STRONG, ...AGREED }, ip(), { signupProof: proof });
  expect(result.ok).toBe(true);
  return { proof, token: vi.mocked(sendVerificationEmail).mock.lastCall![1] };
}

const user = () => prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } });

describe("signing in from the verification link (#155)", () => {
  it("stores only the proof's hash, next to the emailed token", async () => {
    const { proof } = await registerWithProof();
    const row = await prisma.verificationToken.findFirstOrThrow({ where: { identifier: "signup-proof:ada@example.test" } });
    expect(row.token).toBe(hashEmailToken(proof));
  });

  it("link + same browser: verifies, returns the account, and spends both", async () => {
    const { proof, token } = await registerWithProof();

    expect(await signInAfterVerification(token, proof)).toMatchObject({ username: "ada", email: "ada@example.test" });
    expect((await user()).emailVerified).toBeInstanceOf(Date);
    expect(await prisma.verificationToken.count()).toBe(0);
    // Works once.
    expect(await signInAfterVerification(token, proof)).toBeNull();
  });

  it("never signs in with the link alone, a wrong proof, or the proof alone", async () => {
    const { proof, token } = await registerWithProof();
    expect(await signInAfterVerification(token, undefined)).toBeNull();
    expect(await signInAfterVerification(token, newSignupProof())).toBeNull();
    expect(await signInAfterVerification(proof, proof)).toBeNull();
    expect(await signInAfterVerification(undefined, proof)).toBeNull();
    expect((await user()).emailVerified).toBeNull();
  });

  it("refuses another sign-up's proof", async () => {
    const ada = await registerWithProof();
    const bob = await registerWithProof("bob@example.test", "bob");
    expect(await signInAfterVerification(ada.token, bob.proof)).toBeNull();
    expect(await signInAfterVerification(bob.token, ada.proof)).toBeNull();
    expect(await signInAfterVerification(bob.token, bob.proof)).toMatchObject({ username: "bob" });
  });

  it("refuses an expired proof or link", async () => {
    const { proof, token } = await registerWithProof();
    await prisma.verificationToken.update({ where: { token: hashEmailToken(proof) }, data: { expires: new Date(Date.now() - 1000) } });
    expect(await signInAfterVerification(token, proof)).toBeNull();

    const again = await registerWithProof("eve@example.test", "eve");
    await prisma.verificationToken.update({ where: { token: hashEmailToken(again.token) }, data: { expires: new Date(Date.now() - 1000) } });
    expect(await signInAfterVerification(again.token, again.proof)).toBeNull();
  });

  it("a scanner opening the link first verifies but doesn't spend the human's click", async () => {
    const { proof, token } = await registerWithProof();

    expect(await verifyEmailToken(token)).toEqual({ ok: true });
    expect((await user()).emailVerified).toBeInstanceOf(Date);
    // Another device opening it later gets a friendly answer, not an error.
    expect(await verifyEmailToken(token)).toEqual({ ok: true, alreadyVerified: true });
    // The browser that registered still continues straight in.
    expect(await signInAfterVerification(token, proof)).toMatchObject({ username: "ada" });
  });

  it("keeps working with a resent link from the same browser", async () => {
    const { proof } = await registerWithProof();
    await resendVerificationEmail("ada@example.test", ip());
    await vi.waitFor(() => expect(sendVerificationEmail).toHaveBeenCalledTimes(2));
    const resent = vi.mocked(sendVerificationEmail).mock.lastCall![1];
    expect(await signInAfterVerification(resent, proof)).toMatchObject({ username: "ada" });
  });

  it("stores no proof when the email already has a verified account", async () => {
    await makeUser({ email: "owner@example.test" });
    const signupProof = newSignupProof();
    const result = await registerUser(
      { email: "owner@example.test", username: "intruder", password: STRONG, confirmPassword: STRONG, ...AGREED },
      ip(),
      { signupProof }
    );
    // Same answer as a new sign-up (the caller sets the cookie either way).
    expect(result.ok).toBe(true);
    expect(await prisma.verificationToken.count({ where: { identifier: { startsWith: "signup-proof:" } } })).toBe(0);
  });

  it("only one of two racing clicks signs in", async () => {
    const { proof, token } = await registerWithProof();
    const results = await Promise.all([signInAfterVerification(token, proof), signInAfterVerification(token, proof)]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });
});

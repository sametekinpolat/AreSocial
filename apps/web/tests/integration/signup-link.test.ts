import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/mail";
import { hashEmailToken } from "@/lib/tokens";
import { registerUser } from "@/lib/services/account";
import { checkSignUpLink, refuseSignUp, verifySignUpWithPassword } from "@/lib/services/signup-link";
import { newSignupProof } from "@/lib/services/signup-proof";
import { redisAvailable } from "./api-helpers";
import { AGREED, expectFail, expectOk, makeUser } from "./factories";

/** The confirm step of the sign-up link (#397). */

const STRONG = "correct-Horse-battery-staple-91";
const OTHER = "another-Horse-battery-staple-17";
let ipSeq = 0;
const ip = () => `10.97.0.${(ipSeq++ % 250) + 1}`;

async function register(username = "ada", password = STRONG, email = "ada@example.test") {
  const proof = newSignupProof();
  expectOk(await registerUser({ email, username, password, confirmPassword: password, ...AGREED }, ip(), { signupProof: proof }));
  return { proof, token: vi.mocked(sendVerificationEmail).mock.lastCall![1] };
}
const hasRedis = await redisAvailable();
const ada = () => prisma.user.findUnique({ where: { email: "ada@example.test" } });

describe("checkSignUpLink", () => {
  it("names the account and changes nothing, however often it is opened", async () => {
    const { token } = await register();
    const before = await ada();
    for (let i = 0; i < 2; i++) {
      expect(expectOk(await checkSignUpLink(token))).toEqual({ username: "ada", verified: false, sameDevice: false });
    }
    expect(await ada()).toEqual(before);
    expect(before?.emailVerified).toBeNull();
    expect(before?.universityEmailVerifiedAt).toBeNull();
  });

  it("recognises only the proof of that same sign-up", async () => {
    const first = await register();
    const bob = await register("bob", STRONG, "bob@example.test");
    const sameDevice = async (token: string, proof?: string) => expectOk(await checkSignUpLink(token, proof)).sameDevice;
    expect(await sameDevice(first.token, first.proof)).toBe(true);
    expect(await sameDevice(first.token, bob.proof)).toBe(false);
    expect(await sameDevice(first.token, newSignupProof())).toBe(false);
    // The emailed token is not a proof.
    expect(await sameDevice(first.token, first.token)).toBe(false);
    await prisma.verificationToken.update({ where: { token: hashEmailToken(first.proof) }, data: { expires: new Date(Date.now() - 1000) } });
    expect(await sameDevice(first.token, first.proof)).toBe(false);
  });

  it("refuses missing, unknown and expired links, and proofs used as links", async () => {
    const { token, proof } = await register();
    for (const bad of [undefined, "nope", proof]) expectFail(await checkSignUpLink(bad), "INVALID");
    await prisma.verificationToken.update({ where: { token: hashEmailToken(token) }, data: { expires: new Date(Date.now() - 1000) } });
    expectFail(await checkSignUpLink(token), "INVALID");
    expectFail(await verifySignUpWithPassword(token, STRONG, ip()), "INVALID");
    expectFail(await refuseSignUp(token), "INVALID");
    expect((await ada())?.emailVerified).toBeNull();
  });
});

describe("verifySignUpWithPassword", () => {
  it("needs the account's own password, and says so again when opened later", async () => {
    const { token } = await register();
    expectFail(await verifySignUpWithPassword(token, OTHER, ip()), "FORBIDDEN");
    expect((await ada())?.emailVerified).toBeNull();

    expect(expectOk(await verifySignUpWithPassword(token, STRONG, ip()))).toEqual({ email: "ada@example.test" });
    const user = await ada();
    expect(user?.emailVerified).toBeInstanceOf(Date);
    expect(user?.universityEmailVerifiedAt).toBeInstanceOf(Date);

    expect(expectOk(await checkSignUpLink(token)).verified).toBe(true);
    expectOk(await verifySignUpWithPassword(token, STRONG, ip()));
    expect((await ada())?.emailVerified).toEqual(user?.emailVerified);
  });

  it("doesn't verify a stranger's sign-up that replaced one's own", async () => {
    const mine = await register("ada", STRONG);
    const theirs = await register("stranger", OTHER);
    expectFail(await verifySignUpWithPassword(mine.token, STRONG, ip()), "INVALID");
    expect(expectOk(await checkSignUpLink(theirs.token, mine.proof))).toEqual({ username: "stranger", verified: false, sameDevice: false });
    expectFail(await verifySignUpWithPassword(theirs.token, STRONG, ip()), "FORBIDDEN");
    expect((await ada())?.emailVerified).toBeNull();
  });

  it.skipIf(!hasRedis)("stops after too many wrong passwords, even for the right one", async () => {
    const { token } = await register();
    let result = await verifySignUpWithPassword(token, OTHER, ip());
    for (let i = 0; i < 30 && !result.ok && result.code === "FORBIDDEN"; i++) result = await verifySignUpWithPassword(token, OTHER, ip());
    expectFail(result, "RATE_LIMITED");
    expectFail(await verifySignUpWithPassword(token, STRONG, ip()), "RATE_LIMITED");
  });
});

describe("refuseSignUp", () => {
  it("deletes the sign-up with its link and proof, so the address and username are free", async () => {
    const { token } = await register("ada", OTHER);
    expectOk(await refuseSignUp(token));
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.verificationToken.count()).toBe(0);
    expectFail(await refuseSignUp(token), "INVALID");

    const again = await register("ada", STRONG);
    expectOk(await verifySignUpWithPassword(again.token, STRONG, ip()));
  });

  it("never touches a verified account, or anyone else's", async () => {
    const other = await makeUser();
    const { token } = await register();
    expectOk(await verifySignUpWithPassword(token, STRONG, ip()));
    expectFail(await refuseSignUp(token), "CONFLICT");
    expect((await ada())?.emailVerified).toBeInstanceOf(Date);
    expect(await prisma.user.count({ where: { id: other.id } })).toBe(1);
  });
});

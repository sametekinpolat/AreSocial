import { describe, expect, it } from "vitest";
import { authConfig } from "@/auth.config";

type JwtParams = Parameters<typeof authConfig.callbacks.jwt>[0];

describe("authConfig jwt callback (#198)", () => {
  it("copies nothing from an update() payload", async () => {
    const token = { id: "u1", username: undefined, mustSetPassword: true, mustChooseUsername: false };
    const out = await authConfig.callbacks.jwt({
      token: { ...token },
      trigger: "update",
      session: { username: "forged", mustSetPassword: false, mustChooseUsername: false },
    } as unknown as JwtParams);
    expect(out).toEqual(token);
  });

  it("stamps the account's fields at sign-in", async () => {
    const out = await authConfig.callbacks.jwt({
      token: {},
      user: { id: "u1", username: "ada", mustSetPassword: false, mustChooseUsername: true },
      trigger: "signIn",
    } as unknown as JwtParams);
    expect(out).toMatchObject({ id: "u1", username: "ada", mustSetPassword: false, mustChooseUsername: true });
  });
});

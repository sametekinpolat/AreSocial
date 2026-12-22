import { z } from "zod";

/** Two-factor sign-in (#37, #348): the limits both clients and the server use. */
export const TWO_FACTOR_LIMITS = {
  /** Authenticator and email codes. */
  codeDigits: 6,
  /** The step between a correct password and the code. */
  challengeMinutes: 10,
  emailCodeMinutes: 10,
  /** Email codes sent per account in `emailSendWindowMinutes`. */
  emailSendsPerWindow: 3,
  emailSendWindowMinutes: 10,
  /** Wrong codes before a sign-in challenge stops working. */
  wrongCodesPerChallenge: 5,
  /** Wrong codes per account per hour before the second step locks. */
  wrongCodesPerHour: 10,
  lockMinutes: 15,
  recoveryCodeCount: 10,
  /** Recovery codes are two groups of five letters and digits: `k7m2p-x9q4w`. */
  recoveryCodeLength: 10,
  trustedDeviceDays: 30,
  /** A moderator's reset of someone's 2FA waits this long (#348). */
  resetDelayHours: 72,
  /** The moderator's note on how they checked who asked. */
  resetNoteMax: 500,
  /** Authenticator time step, and how many steps early or late are accepted. */
  totpStepSeconds: 30,
  totpWindow: 1,
} as const;

export const TWO_FACTOR_METHODS = ["totp", "email"] as const;
export type TwoFactorMethodName = (typeof TWO_FACTOR_METHODS)[number];

/**
 * A code as typed: spaces and dashes are dropped and letters lower-cased, so
 * "123 456" and "K7M2P-X9Q4W" both work. Six digits are an authenticator or
 * email code; ten letters and digits are a recovery code.
 */
export const TwoFactorCodeSchema = z
  .string({ message: "Enter the code." })
  .max(40, { message: "That code isn't valid." })
  .transform((value) => value.replace(/[\s-]/g, "").toLowerCase())
  .pipe(
    z
      .string()
      .min(1, { message: "Enter the code." })
      .regex(/^(\d{6}|[a-z0-9]{10})$/, { message: "Enter the 6-digit code, or a recovery code." }),
  );

export const isRecoveryCodeShape = (code: string) => code.length === TWO_FACTOR_LIMITS.recoveryCodeLength;

/** The token a correct password returns when a code is still needed. Opaque to clients. */
export const TwoFactorChallengeSchema = z.string({ message: "Sign in again." }).min(20).max(200);

/** A remembered device's token (#348): kept in secure storage by the app, in a cookie on the web. */
export const TrustedDeviceTokenSchema = z.string().min(20).max(200);

/** A checkbox: `true` from JSON, "on" or "true" from a form. Anything else is unticked. */
const checkbox = z.preprocess((val) => val === true || val === "on" || val === "true", z.boolean());

/** The second step of a sign-in: the challenge, a code and "Remember this device". */
export const TwoFactorLoginSchema = z.object({
  challenge: TwoFactorChallengeSchema,
  code: TwoFactorCodeSchema,
  rememberDevice: checkbox.optional().default(false),
});

/** "Email me a code" on the code step. */
export const TwoFactorEmailCodeSchema = z.object({ challenge: TwoFactorChallengeSchema });

/** The password half of a proof. */
export const TwoFactorPasswordSchema = z
  .string({ message: "Enter your password." })
  .min(1, { message: "Enter your password." })
  .max(200);

/** Starting to add a method (#349): the password, so an unlocked computer isn't enough. */
export const TwoFactorStartSchema = z.object({ password: TwoFactorPasswordSchema });

/** Changes that need proof (#348): turning 2FA off, removing a method, new recovery codes. */
export const TwoFactorProofSchema = z.object({
  password: TwoFactorPasswordSchema,
  code: TwoFactorCodeSchema,
});

/** Confirming a new method with its first code. */
export const TwoFactorConfirmSchema = z.object({ code: TwoFactorCodeSchema });

export const TwoFactorMethodSchema = z.enum(TWO_FACTOR_METHODS, { message: "Choose a method." });

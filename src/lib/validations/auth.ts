import { z } from "zod";

/** Shared with the auth forms so hints and checks never drift from validation. */
export const AUTH_LIMITS = {
  usernameMin: 2,
  usernameMax: 30,
  passwordMin: 8,
  /** Accounts created with a temporary password must pick a longer one. */
  provisionedPasswordMin: 12,
  passwordMax: 100,
  /**
   * Lowest zxcvbn score (0–4) a new password may have. 3 = "safely
   * unguessable": resists offline slow-hash attacks. Strength is checked with
   * zxcvbn instead of character-class rules — see lib/password-strength.ts.
   */
  passwordMinScore: 3,
  /** How long a password-reset link works. */
  passwordResetTtlMinutes: 60,
  /**
   * How often a signed-in token is compared with the account's
   * sessionVersion. A password reset signs other devices out within this.
   */
  sessionRecheckMinutes: 5,
  /** How long the proof that keeps the current session after a password change stays usable. */
  sessionProofTtlMinutes: 5,
} as const;

export const passwordSchema = (min: number) =>
  z
    .string()
    .min(min, { message: `Password must be at least ${min} characters long` })
    .max(AUTH_LIMITS.passwordMax, { message: "Password is too long" });

const usernameSchema = z
  .string()
  .trim()
  .min(AUTH_LIMITS.usernameMin, { message: `Username must be at least ${AUTH_LIMITS.usernameMin} characters long` })
  .max(AUTH_LIMITS.usernameMax, { message: `Username cannot exceed ${AUTH_LIMITS.usernameMax} characters` });

export const LoginSchema = z.object({
  identifier: z.string().min(1, { message: "Email or username is required" }),
  password: z.string().min(1, { message: "Password is required" }),
});

export const RegisterSchema = z
  .object({
    email: z.string().email({ message: "Invalid email structure" }),
    username: usernameSchema,
    password: passwordSchema(AUTH_LIMITS.passwordMin),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const OnboardingSchema = z.object({
  email: z.string().email({ message: "Invalid email structure" }),
  username: usernameSchema,
});

export const SetPasswordSchema = z
  .object({
    password: passwordSchema(AUTH_LIMITS.provisionedPasswordMin),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, { message: "Passwords do not match", path: ["confirm"] });

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().email({ message: "Enter a valid email address" }),
});

/** `min` depends on the account (see `resetPassword`), so it is passed in. */
export const ResetPasswordSchema = (min: number) =>
  z
    .object({
      password: passwordSchema(min),
      confirm: z.string(),
    })
    .refine((data) => data.password === data.confirm, { message: "Passwords do not match", path: ["confirm"] });

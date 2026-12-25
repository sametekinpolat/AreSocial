import { z } from "zod";
import { SIGN_UP_AGREEMENTS } from "../legal";

/** Shared with the auth forms so hints and checks never drift from validation. */
export const AUTH_LIMITS = {
  usernameMin: 2,
  usernameMax: 30,
  /** Lowercase letters, numbers and underscores; capitals are lowercased first. */
  usernamePattern: /^[a-z0-9_]+$/,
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
  /** The wait between two "Resend email" presses: the server's limit and the countdown on the button (#406). */
  resendWaitSeconds: 60,
  /** Sign-up emails one address can get in an hour, sign-ups and resends together (#406). */
  signUpEmailsPerHour: 5,
  /**
   * How often a signed-in token is compared with the account's
   * sessionVersion. A password reset signs other devices out within this.
   */
  sessionRecheckMinutes: 5,
  /** How long the proof that keeps the current session after a password change stays usable. */
  sessionProofTtlMinutes: 5,
  /** Connecting GitHub or Microsoft (#392): how long after entering the password the provider has to send the person back. */
  connectProofTtlMinutes: 10,
} as const;

export const passwordSchema = (min: number) =>
  z
    .string()
    .min(min, { message: `Password must be at least ${min} characters long` })
    .max(AUTH_LIMITS.passwordMax, { message: "Password is too long" });

/**
 * Names nobody may sign up with, so no one can pose as the team. Compared
 * after lowercasing. Existing accounts that already hold one keep it.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "admin",
  "administrator",
  "aresocial",
  "mod",
  "mods",
  "moderator",
  "moderators",
  "staff",
  "support",
  "help",
  "team",
  "official",
  "system",
  "root",
  "security",
  "abuse",
  "legal",
  "privacy",
  "null",
  "undefined",
  "deleted",
  "anonymous",
  "me",
  "settings",
]);

/**
 * Names shaped like the placeholder shown for accounts without a username
 * (`user_` + 6 hex characters, see `placeholderName`), so no one can pass
 * for such an account.
 */
export const PLACEHOLDER_USERNAME = /^user_[0-9a-f]{6}$/;

/** How a username is stored and compared: trimmed and lowercase. */
export const normalizeUsername = (value: string) => value.trim().toLowerCase();

/**
 * The one username rule (#140), shared by sign-up, onboarding, choosing a
 * new username and the availability check. Capitals are lowercased rather
 * than refused.
 */
export const usernameSchema = z
  .string()
  .transform(normalizeUsername)
  .pipe(
    z
      .string()
      .min(AUTH_LIMITS.usernameMin, { message: `Username must be at least ${AUTH_LIMITS.usernameMin} characters long` })
      .max(AUTH_LIMITS.usernameMax, { message: `Username cannot exceed ${AUTH_LIMITS.usernameMax} characters` })
      .regex(AUTH_LIMITS.usernamePattern, { message: "Use only letters, numbers and underscores" })
      .refine((name) => !RESERVED_USERNAMES.has(name) && !PLACEHOLDER_USERNAME.test(name), {
        message: "That username is reserved",
      }),
  );

export const LoginSchema = z.object({
  identifier: z.string().trim().min(1, { message: "Email or username is required" }),
  password: z.string().min(1, { message: "Password is required" }),
});

/** A checkbox: `true` from JSON, "on" or "true" from a form. Anything else is unticked. */
const checkbox = z.preprocess((val) => val === true || val === "on" || val === "true", z.boolean());

/** A checkbox that must be ticked. */
const agreed = (message: string) => checkbox.refine((val) => val, { message });

export const RegisterSchema = z
  .object({
    // Lower-cased: the university address is unique whatever the case (#274).
    email: z.string().trim().toLowerCase().pipe(z.email({ message: "Invalid email structure" })),
    username: usernameSchema,
    password: passwordSchema(AUTH_LIMITS.passwordMin),
    confirmPassword: z.string(),
    // Required on every client (#308): the server refuses without them.
    acceptTerms: agreed(SIGN_UP_AGREEMENTS.acceptTerms.missing),
    acknowledgePrivacy: agreed(SIGN_UP_AGREEMENTS.acknowledgePrivacy.missing),
    platformUpdateEmails: checkbox.optional().default(false),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

/** @deprecated OAuth onboarding was removed (#274); kept until the app stops sending it. */
export const OnboardingSchema = z.object({
  email: z.string().email({ message: "Invalid email structure" }),
  username: usernameSchema,
});

export const ChooseUsernameSchema = z.object({ username: usernameSchema });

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

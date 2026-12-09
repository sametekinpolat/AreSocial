import { z } from "zod";

/** Shared with the auth forms so hints and checks never drift from validation. */
export const AUTH_LIMITS = {
  usernameMin: 2,
  usernameMax: 30,
  passwordMin: 8,
  /** Accounts created with a temporary password must pick a longer one. */
  provisionedPasswordMin: 12,
  passwordMax: 100,
} as const;

/** Character rules every password must meet (length is checked separately). */
export const PASSWORD_RULES = [
  { id: "upper", label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { id: "lower", label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { id: "number", label: "A number", test: (p: string) => /\d/.test(p) },
] as const;

/** Every rule a password of at least `min` characters must pass, with its label. */
export function passwordChecks(password: string, min: number = AUTH_LIMITS.passwordMin) {
  return [
    { id: "length", label: `At least ${min} characters`, met: password.length >= min },
    ...PASSWORD_RULES.map((r) => ({ id: r.id, label: r.label, met: r.test(password) })),
  ];
}

const passwordSchema = (min: number) =>
  z
    .string()
    .min(min, { message: `Password must be at least ${min} characters long` })
    .max(AUTH_LIMITS.passwordMax, { message: "Password is too long" })
    .refine((p) => PASSWORD_RULES.every((r) => r.test(p)), {
      message: "Password must contain at least one uppercase letter, one lowercase letter, and one number",
    });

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
  userId: z.string().min(1, { message: "User ID is required" }),
});

export const SetPasswordSchema = z
  .object({
    password: passwordSchema(AUTH_LIMITS.provisionedPasswordMin),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, { message: "Passwords do not match", path: ["confirm"] });

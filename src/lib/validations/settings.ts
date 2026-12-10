import { z } from "zod";
import { AUTH_LIMITS, passwordSchema } from "@/lib/validations/auth";
import { MEDIA_RULES } from "@/lib/validations/media";

/** Shared with the settings forms so hints and checks never drift from validation. */
export const SETTINGS_LIMITS = {
  nameMax: 50,
  /** Avatar and banner uploads; the real rules live in MEDIA_RULES. */
  imageMaxBytes: MEDIA_RULES.AVATAR.maxBytes,
  imageTypes: MEDIA_RULES.AVATAR.types,
  /** How long an email-change link stays valid. */
  emailChangeTtlMs: 60 * 60 * 1000,
} as const;

export const THEMES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEMES)[number];

export const ProfileSettingsSchema = z.object({
  // Empty clears the display name, so the profile falls back to the username.
  name: z
    .string()
    .trim()
    .max(SETTINGS_LIMITS.nameMax, { message: `Display name cannot exceed ${SETTINGS_LIMITS.nameMax} characters` })
    .transform((v) => v || null),
});

export const PreferencesSchema = z.object({
  theme: z.enum(THEMES, { message: "Pick light, dark or system" }),
});

export const EmailChangeSchema = z.object({
  email: z.string().trim().email({ message: "Enter a valid email address" }),
});

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { message: "Enter your current password" }),
    password: passwordSchema(AUTH_LIMITS.passwordMin),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Passwords do not match", path: ["confirm"] })
  .refine((d) => d.password !== d.currentPassword, {
    message: "Pick a password you haven't used here before",
    path: ["password"],
  });

import { z } from "zod";
import { AUTH_LIMITS, LoginSchema } from "./auth";
import { TrustedDeviceTokenSchema } from "./two-factor";

/** Mobile sign-in (#160). */
export const MOBILE_AUTH_LIMITS = {
  /** How long an access token works. The app refreshes it before then. */
  accessTokenMinutes: 15,
  deviceNameMax: 64,
  /** Refresh tokens are `<uuid>.<43 base64url characters>`; anything much longer is junk. */
  refreshTokenMax: 128,
} as const;

export const MOBILE_PLATFORMS = ["ios", "android"] as const;
export type MobilePlatformName = (typeof MOBILE_PLATFORMS)[number];

/**
 * The name the app reports for the device, e.g. "Pixel 8". Invisible
 * characters are dropped; line breaks and other control characters become
 * single spaces, so the name fits on one line in emails and settings.
 */
const deviceNameSchema = z
  .string()
  .transform((value) =>
    value
      .replace(/\p{Cf}/gu, "")
      .replace(/[\p{Cc}\s]+/gu, " ")
      .trim(),
  )
  .pipe(
    z
      .string()
      .min(1, { message: "Device name is required" })
      .max(MOBILE_AUTH_LIMITS.deviceNameMax, { message: "Device name is too long" }),
  );

/**
 * A sign-up proof (#306): 32 random bytes, base64url (43 characters).
 * Anything much longer is junk.
 */
const signupProofSchema = z.string().min(1).max(128);

/** `POST /api/v1/auth/verification-status` (#306). */
export const VerificationStatusSchema = z.object({ proof: signupProofSchema });

const linkTokenSchema = z.string().min(1).max(200);

/** `POST /api/v1/auth/verify-email/check` (#397): the link's token, and this device's sign-up proof if it has one. */
export const CheckSignUpLinkSchema = z.object({ token: linkTokenSchema, proof: signupProofSchema.optional() });

/**
 * `POST /api/v1/auth/verify-email` (#272): the link's token, with either the
 * app's sign-up proof and the device, to sign in at once (#306), or the
 * account's password (#397).
 */
export const VerifyEmailLinkSchema = z.object({
  token: linkTokenSchema,
  proof: signupProofSchema.optional(),
  password: z.string().min(1).max(AUTH_LIMITS.passwordMax).optional(),
  deviceName: deviceNameSchema.optional(),
  platform: z.enum(MOBILE_PLATFORMS).optional(),
});

export const MobileLoginSchema = LoginSchema.extend({
  deviceName: deviceNameSchema,
  platform: z.enum(MOBILE_PLATFORMS),
  /** This phone's remembered-device token (#348): skips the code step while it's valid. */
  trustedDeviceToken: TrustedDeviceTokenSchema.optional(),
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1).max(MOBILE_AUTH_LIMITS.refreshTokenMax),
});

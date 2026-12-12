import type { ServiceErrorCode } from "./result";

/**
 * Shapes of the HTTP API that the mobile app calls (`/api/v1`). Errors always
 * look like `{ error: { code, message } }`; `code` is stable, `message` is
 * user-facing text.
 */
export type ApiErrorCode =
  | ServiceErrorCode
  /** 401: missing, invalid or expired credentials or token. */
  | "UNAUTHORIZED"
  /** 429 */
  | "RATE_LIMITED"
  /** 403: the password was right, but the email isn't verified yet. */
  | "EMAIL_NOT_VERIFIED"
  /** 403: finish onboarding (password, username) before anything else. */
  | "ONBOARDING_REQUIRED";

export type ApiError = { error: { code: ApiErrorCode; message: string } };

/** What the account must still do before it can use the app, like the web's onboarding redirects. */
export type Onboarding = {
  mustSetPassword: boolean;
  mustChooseUsername: boolean;
  /** No username yet: onboarding was never finished. */
  needsUsername: boolean;
  complete: boolean;
};

export type MobileTokens = {
  /** Send as `Authorization: Bearer <accessToken>`. */
  accessToken: string;
  /** ISO time; refresh shortly before it. */
  accessTokenExpiresAt: string;
  /** Keep in secure storage. Changes on every refresh: always store the newest one. */
  refreshToken: string;
};

export type MobileUser = { id: string; username: string | null; name: string | null };

/** `status` leaves room for a second step such as two-factor authentication (#37). */
export type MobileLoginResponse = { status: "signed_in"; user: MobileUser; onboarding: Onboarding } & MobileTokens;

export type MobileRefreshResponse = MobileTokens & { onboarding: Onboarding };

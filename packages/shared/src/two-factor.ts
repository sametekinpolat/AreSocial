import { TWO_FACTOR_LIMITS, type TwoFactorMethodName } from "./validations/two-factor";

/**
 * Wording and small rules for the two-factor screens (#349, #350), shared
 * so the web and the app say and do the same.
 */

/** Where the code being typed comes from. Recovery codes always work too. */
export type CodeSource = TwoFactorMethodName | "recovery";

/** The authenticator app when the account has it, else email. */
export const defaultCodeSource = (methods: readonly TwoFactorMethodName[]): CodeSource =>
  methods.includes("totp") ? "totp" : "email";

export const CODE_SOURCE_TEXT: Record<CodeSource, { label: string; hint: string }> = {
  totp: { label: "Authenticator code", hint: `The ${TWO_FACTOR_LIMITS.codeDigits}-digit code your authenticator app shows now.` },
  email: {
    label: "Code from your email",
    hint: `${TWO_FACTOR_LIMITS.codeDigits} digits. It works for ${TWO_FACTOR_LIMITS.emailCodeMinutes} minutes; only the newest one counts.`,
  },
  recovery: { label: "Recovery code", hint: "One of the codes you saved, like k7m2p-x9q4w. Each works once." },
};

/** Shown instead of a form that asks for the password, when the account has none (#394). */
export const SET_PASSWORD_FIRST = "Set a password first. We ask for it before changing your email.";

/** The same, when connecting GitHub or Microsoft (#392). */
export const SET_PASSWORD_BEFORE_CONNECT = "Set a password first. We ask for it before connecting another way to sign in.";

/** What "Copy", "Download" and "Share" give for a new set of recovery codes. */
export const recoveryCodesText = (codes: readonly string[]) =>
  `AreSocial recovery codes\n\nEach code works once, instead of a code from your app or email.\nKeep them somewhere safe and private.\n\n${codes.join("\n")}\n`;

/** An authenticator key in groups of four, easier to read and type. */
export const groupKey = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

/** From here on, Settings points out that few recovery codes are left. */
export const FEW_RECOVERY_CODES = 3;

/** How long "Not now" hides the "Protect your account" prompt. */
export const PROTECT_ACCOUNT_SNOOZE_DAYS = 90;

/** The header with this phone's remembered-device token, so the list can mark it. Never in the URL, which gets logged. */
export const TRUSTED_DEVICE_HEADER = "x-trusted-device";

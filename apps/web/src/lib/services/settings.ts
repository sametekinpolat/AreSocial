import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { configuredOAuthProviders } from "@/lib/auth-providers";
import { deleteExpiredTokens, hashEmailToken, newEmailToken } from "@/lib/tokens";
import { sendEmailChangeEmail } from "@/lib/mail";
import { passwordStrengthError } from "@aresocial/shared/password-strength";
import { checkRateLimit, emailRateLimit, loginRateLimit } from "@/lib/rate-limit";
import { BCRYPT_ROUNDS } from "@/lib/services/account";
import { fail, guard, invalid, isUniqueViolation, ok, type ServiceResult } from "@/lib/services/result";
import { issueSessionProof, RAISE_SESSION_VERSION } from "@/lib/services/session-version";
import { endSessionsArgs, listSessions, type CurrentSession } from "@/lib/services/sessions";
import {
  ChangePasswordSchema,
  EmailChangeSchema,
  PreferencesSchema,
  ProfileSettingsSchema,
  SETTINGS_LIMITS,
  THEMES,
  type ThemePreference,
} from "@aresocial/shared/validations/settings";

/**
 * The signed-in user's own settings: profile, preferences and credentials.
 * `userId` always comes from the caller's session, never from the request.
 */

// Email-change tokens live in VerificationToken next to sign-up tokens; this
// prefix keeps them apart (a sign-up token's identifier is a bare email).
const EMAIL_CHANGE_PREFIX = "email-change:";
const emailChangeIdentifier = (userId: string, email: string) => `${EMAIL_CHANGE_PREFIX}${userId}:${email}`;
const parseEmailChangeIdentifier = (identifier: string) => {
  if (!identifier.startsWith(EMAIL_CHANGE_PREFIX)) return null;
  const rest = identifier.slice(EMAIL_CHANGE_PREFIX.length);
  const split = rest.indexOf(":");
  return split > 0 ? { userId: rest.slice(0, split), email: rest.slice(split + 1) } : null;
};

const asTheme = (value: string | null | undefined): ThemePreference =>
  (THEMES as readonly string[]).includes(value ?? "") ? (value as ThemePreference) : "system";

// ─── Reads ───────────────────────────────────────────────────────────────────

/** Everything the settings pages show. null when the account no longer exists. */
export async function getAccountSettings(userId: string, currentSession: CurrentSession = null) {
  const [user, pending, devices] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        bannerImageUrl: true,
        createdAt: true,
        postKarma: true,
        commentKarma: true,
        passwordHash: true,
        preferences: { select: { theme: true } },
        accounts: { select: { provider: true }, orderBy: { provider: "asc" } },
      },
    }),
    prisma.verificationToken.findFirst({
      where: { identifier: { startsWith: `${EMAIL_CHANGE_PREFIX}${userId}:` }, expires: { gt: new Date() } },
      select: { identifier: true },
    }),
    listSessions(userId, currentSession),
  ]);
  if (!user) return null;

  const { passwordHash, preferences, accounts, ...profile } = user;
  return {
    ...profile,
    hasPassword: passwordHash !== null,
    devices,
    theme: asTheme(preferences?.theme),
    linkedProviders: [...new Set(accounts.map((a) => a.provider))],
    /** Providers this deployment offers, connected or not (#147). */
    availableProviders: configuredOAuthProviders() as string[],
    pendingEmail: pending ? (parseEmailChangeIdentifier(pending.identifier)?.email ?? null) : null,
  };
}

export type AccountSettings = NonNullable<Awaited<ReturnType<typeof getAccountSettings>>>;

/** The saved theme, or null when the user never picked one. */
export async function getThemePreference(userId: string): Promise<ThemePreference | null> {
  const prefs = await prisma.userPreference.findUnique({ where: { userId }, select: { theme: true } });
  return prefs ? asTheme(prefs.theme) : null;
}

// ─── Profile & preferences ───────────────────────────────────────────────────

/** Saves the display name (empty clears it); returns the account's names after the change. */
export async function updateProfile(
  userId: string,
  input: { name: unknown }
): Promise<ServiceResult<{ user: { id: string; username: string | null; name: string | null } }>> {
  const parsed = ProfileSettingsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Check your profile details.");

  return guard("updateProfile", "Couldn't save your profile. Please try again.", async () => {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { name: parsed.data.name },
      select: { id: true, username: true, name: true },
    });
    return ok("Profile saved", { user });
  });
}

export async function updatePreferences(userId: string, input: { theme: unknown }): Promise<ServiceResult> {
  const parsed = PreferencesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Check your preferences.");

  return guard("updatePreferences", "Couldn't save your preferences. Please try again.", async () => {
    await prisma.userPreference.upsert({
      where: { userId },
      create: { userId, theme: parsed.data.theme },
      update: { theme: parsed.data.theme },
    });
    return ok("Preferences saved");
  });
}

// ─── Email change ────────────────────────────────────────────────────────────

/**
 * Sends a confirmation link to the new address. The account keeps its
 * current email until that link is opened (see `confirmEmailChange`).
 */
export async function requestEmailChange(userId: string, input: { email: unknown }): Promise<ServiceResult> {
  const parsed = EmailChangeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Enter a valid email address.");
  const { email } = parsed.data;

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) return fail("NOT_FOUND", "Account not found.");
  if (user.email === email) return fail("CONFLICT", "That's already your email.");

  const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (taken) return fail("CONFLICT", "That email is already in use.");

  const { success: allowed } = await checkRateLimit(emailRateLimit, `email-change:${userId}`);
  if (!allowed) return fail("RATE_LIMITED", "We just sent a link. Please wait a few minutes before trying again.");

  return guard("requestEmailChange", "Couldn't send the confirmation email. Please try again.", async () => {
    // Stored hashed, like every emailed token (#213).
    const token = newEmailToken();
    await deleteExpiredTokens();
    await prisma.$transaction([
      // Only the latest request counts.
      prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: `${EMAIL_CHANGE_PREFIX}${userId}:` } } }),
      prisma.verificationToken.create({
        data: {
          identifier: emailChangeIdentifier(userId, email),
          token: hashEmailToken(token),
          expires: new Date(Date.now() + SETTINGS_LIMITS.emailChangeTtlMs),
        },
      }),
    ]);
    await sendEmailChangeEmail(email, token);
    return ok(`We sent a confirmation link to ${email}.`);
  });
}

export async function cancelEmailChange(userId: string): Promise<ServiceResult> {
  return guard("cancelEmailChange", "Couldn't cancel the email change.", async () => {
    await prisma.verificationToken.deleteMany({
      where: { identifier: { startsWith: `${EMAIL_CHANGE_PREFIX}${userId}:` } },
    });
    return ok("Email change cancelled");
  });
}

/** Opens an email-change link: swaps in the new address, already verified. */
export async function confirmEmailChange(token: string | undefined): Promise<ServiceResult<{ email: string }>> {
  if (!token) return fail("INVALID", "This link is missing its token.");

  const hash = hashEmailToken(token);
  const row = await prisma.verificationToken.findUnique({ where: { token: hash } });
  const target = row ? parseEmailChangeIdentifier(row.identifier) : null;
  if (!row || !target) return fail("NOT_FOUND", "This link is invalid or was already used.");
  if (row.expires.getTime() < Date.now()) {
    await prisma.verificationToken.delete({ where: { token: hash } }).catch(() => {});
    return fail("INVALID", "This link has expired. Request a new one from your settings.");
  }

  return guard("confirmEmailChange", "Couldn't update your email. Please try again.", async () => {
    try {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: target.userId },
          data: { email: target.email, emailVerified: new Date() },
        }),
        prisma.verificationToken.delete({ where: { token: hash } }),
      ]);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("CONFLICT", "That email was taken by another account in the meantime.");
      throw error;
    }
    return ok("Your email is updated", { email: target.email });
  });
}

// ─── Password change ─────────────────────────────────────────────────────────

export async function changePassword(
  userId: string,
  input: { currentPassword: unknown; password: unknown; confirm: unknown },
  /** The browser making the change stays signed in (#266). */
  keepWebSessionId: string | null = null
): Promise<ServiceResult<{ sessionProof: string }>> {
  const parsed = ChangePasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Check your passwords.");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, username: true, email: true, name: true },
  });
  if (!user) return fail("NOT_FOUND", "Account not found.");
  if (!user.passwordHash) return fail("FORBIDDEN", "This account signs in with a linked provider, not a password.");

  // Same budget as sign-in, so this can't be used to guess the current password.
  const { success: allowed } = await checkRateLimit(loginRateLimit, `password-change:${userId}`);
  if (!allowed) return fail("RATE_LIMITED", "Too many attempts. Please wait a minute and try again.");

  const matches = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!matches) return fail("INVALID", "Your current password is incorrect.");

  const weak = passwordStrengthError(parsed.data.password, [user.username, user.email, user.name]);
  if (weak) return fail("INVALID", weak);

  return guard("changePassword", "Couldn't change your password. Please try again.", async () => {
    const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_ROUNDS);
    // Signs out every other session; the caller passes the proof to
    // update() so the session that made the change stays signed in.
    // Every other web and mobile session ends at once (#160, #266).
    const [{ sessionVersion }] = await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { passwordHash, ...RAISE_SESSION_VERSION },
        select: { sessionVersion: true },
      }),
      prisma.mobileSession.updateMany(endSessionsArgs(userId, "PASSWORD_CHANGED")),
      prisma.webSession.updateMany(endSessionsArgs(userId, "PASSWORD_CHANGED", keepWebSessionId)),
    ]);
    return ok("Password changed", { sessionProof: issueSessionProof(userId, sessionVersion) });
  });
}

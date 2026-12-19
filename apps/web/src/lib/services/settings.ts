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
import { universityAddressHeld } from "@/lib/services/membership";
import { universityEmailDomains } from "@/lib/university";
import { isUniversityEmail, universityEmailMessage } from "@aresocial/shared/university";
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

// Changing the university (membership) address (#274) uses the same link
// and page as a contact address change; the prefix tells them apart.
const MEMBERSHIP_CHANGE_PREFIX = "membership-change:";
const membershipChangeIdentifier = (userId: string, email: string) => `${MEMBERSHIP_CHANGE_PREFIX}${userId}:${email}`;
const parseChangeIdentifier = (identifier: string) => {
  for (const [prefix, kind] of [
    [EMAIL_CHANGE_PREFIX, "contact"],
    [MEMBERSHIP_CHANGE_PREFIX, "membership"],
  ] as const) {
    if (!identifier.startsWith(prefix)) continue;
    const rest = identifier.slice(prefix.length);
    const split = rest.indexOf(":");
    return split > 0 ? { kind, userId: rest.slice(0, split), email: rest.slice(split + 1) } : null;
  }
  return null;
};

const sameAddress = (a: string | null | undefined, b: string | null | undefined) =>
  Boolean(a && b && a.toLowerCase() === b.toLowerCase());

const asTheme = (value: string | null | undefined): ThemePreference =>
  (THEMES as readonly string[]).includes(value ?? "") ? (value as ThemePreference) : "system";

// ─── Reads ───────────────────────────────────────────────────────────────────

/** Everything the settings pages show. null when the account no longer exists. */
export async function getAccountSettings(userId: string, currentSession: CurrentSession = null) {
  const [user, pending, pendingMembership, devices] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        name: true,
        email: true,
        emailVerified: true,
        universityEmail: true,
        universityEmailVerifiedAt: true,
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
    prisma.verificationToken.findFirst({
      where: { identifier: { startsWith: `${MEMBERSHIP_CHANGE_PREFIX}${userId}:` }, expires: { gt: new Date() } },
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
    /** A new university address waiting for its link to be opened (#274). */
    pendingUniversityEmail: pendingMembership ? (parseChangeIdentifier(pendingMembership.identifier)?.email ?? null) : null,
    /** The contact address is the university one (#274). */
    contactIsUniversity: sameAddress(profile.email, profile.universityEmail),
    /**
     * Settings reminds these accounts (#274): the university address is the
     * only way in by email, and it closes after graduation.
     */
    onlyUniversityEmail: sameAddress(profile.email, profile.universityEmail) && accounts.length === 0,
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

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, universityEmail: true } });
  if (!user) return fail("NOT_FOUND", "Account not found.");
  if (user.email === email) return fail("CONFLICT", "That's already your email.");
  // A contact address is a personal one (#274): university addresses are
  // membership addresses, changed with requestMembershipChange.
  if (sameAddress(email, user.universityEmail)) {
    return fail("CONFLICT", "That's your university email. Choose it as your contact address instead.");
  }
  if (user.universityEmail && isUniversityEmail(email, universityEmailDomains())) {
    return fail("INVALID", "Use a personal address here. To change your university email, use “Change university email”.");
  }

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

/**
 * Opens an email-change link: swaps in the new contact address, already
 * verified. A membership-change link (#274) replaces the university
 * address instead, and the contact address with it when that was the old
 * university address.
 */
export async function confirmEmailChange(
  token: string | undefined
): Promise<ServiceResult<{ email: string; kind: "contact" | "membership" }>> {
  if (!token) return fail("INVALID", "This link is missing its token.");

  const hash = hashEmailToken(token);
  const row = await prisma.verificationToken.findUnique({ where: { token: hash } });
  const target = row ? parseChangeIdentifier(row.identifier) : null;
  if (!row || !target) return fail("NOT_FOUND", "This link is invalid or was already used.");
  if (row.expires.getTime() < Date.now()) {
    await prisma.verificationToken.delete({ where: { token: hash } }).catch(() => {});
    return fail("INVALID", "This link has expired. Request a new one from your settings.");
  }

  type Changed = ServiceResult<{ email: string; kind: "contact" | "membership" }>;
  return guard("confirmEmailChange", "Couldn't update your email. Please try again.", async (): Promise<Changed> => {
    const now = new Date();
    try {
      if (target.kind === "membership") {
        if (await universityAddressHeld(target.email, target.userId)) {
          await prisma.verificationToken.delete({ where: { token: hash } });
          return fail("CONFLICT", UNIVERSITY_EMAIL_UNAVAILABLE);
        }
        const user = await prisma.user.findUnique({
          where: { id: target.userId },
          select: { email: true, universityEmail: true },
        });
        if (!user) return fail("NOT_FOUND", "This link is invalid or was already used.");
        const moveContact = !user.email || sameAddress(user.email, user.universityEmail);
        await prisma.$transaction([
          prisma.user.update({
            where: { id: target.userId },
            data: {
              universityEmail: target.email,
              universityEmailVerifiedAt: now,
              ...(moveContact ? { email: target.email, emailVerified: now } : {}),
            },
          }),
          prisma.verificationToken.delete({ where: { token: hash } }),
        ]);
        return ok("Your university email is updated", { email: target.email, kind: "membership" as const });
      }
      await prisma.$transaction([
        prisma.user.update({ where: { id: target.userId }, data: { email: target.email, emailVerified: now } }),
        prisma.verificationToken.delete({ where: { token: hash } }),
      ]);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("CONFLICT", "That email was taken by another account in the meantime.");
      throw error;
    }
    return ok("Your email is updated", { email: target.email, kind: "contact" as const });
  });
}

// ─── University address (#274) ──────────────────────────────────────────────

/** Never says which account holds the address, or whether a deleted one does. */
const UNIVERSITY_EMAIL_UNAVAILABLE = "That university email can't be used for this account.";

/**
 * Starts changing the membership address: only to another university
 * address (e.g. a student who becomes staff), proven again by a link.
 * The old address stays until the link is opened.
 */
export async function requestMembershipChange(userId: string, input: { email: unknown }): Promise<ServiceResult> {
  const parsed = EmailChangeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Enter a valid email address.");
  const email = parsed.data.email.toLowerCase();
  const domains = universityEmailDomains();
  if (!isUniversityEmail(email, domains)) return fail("INVALID", universityEmailMessage(domains));

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { universityEmail: true } });
  if (!user) return fail("NOT_FOUND", "Account not found.");
  if (sameAddress(user.universityEmail, email)) return fail("CONFLICT", "That's already your university email.");
  const contactTaken = await prisma.user.findFirst({ where: { email, NOT: { id: userId } }, select: { id: true } });
  if (contactTaken || (await universityAddressHeld(email, userId))) return fail("CONFLICT", UNIVERSITY_EMAIL_UNAVAILABLE);

  const { success: allowed } = await checkRateLimit(emailRateLimit, `membership-change:${userId}`);
  if (!allowed) return fail("RATE_LIMITED", "We just sent a link. Please wait a few minutes before trying again.");

  return guard("requestMembershipChange", "Couldn't send the confirmation email. Please try again.", async () => {
    const token = newEmailToken();
    await deleteExpiredTokens();
    await prisma.$transaction([
      prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: `${MEMBERSHIP_CHANGE_PREFIX}${userId}:` } } }),
      prisma.verificationToken.create({
        data: {
          identifier: membershipChangeIdentifier(userId, email),
          token: hashEmailToken(token),
          expires: new Date(Date.now() + SETTINGS_LIMITS.emailChangeTtlMs),
        },
      }),
    ]);
    await sendEmailChangeEmail(email, token);
    return ok(`We sent a confirmation link to ${email}.`);
  });
}

export async function cancelMembershipChange(userId: string): Promise<ServiceResult> {
  return guard("cancelMembershipChange", "Couldn't cancel the change.", async () => {
    await prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: `${MEMBERSHIP_CHANGE_PREFIX}${userId}:` } } });
    return ok("University email change cancelled");
  });
}

/**
 * Makes the proven university address the contact address again (#274):
 * where sign-in by email, password resets and security emails go. A
 * pending personal address change is dropped.
 */
export async function useUniversityAsContact(userId: string): Promise<ServiceResult<{ email: string }>> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, universityEmail: true, universityEmailVerifiedAt: true },
  });
  if (!user) return fail("NOT_FOUND", "Account not found.");
  if (!user.universityEmail || !user.universityEmailVerifiedAt) {
    return fail("CONFLICT", "Your account has no proven university email.");
  }
  if (sameAddress(user.email, user.universityEmail)) return fail("CONFLICT", "That's already your contact address.");
  const email = user.universityEmail;

  return guard("useUniversityAsContact", "Couldn't change your contact address. Please try again.", async () => {
    try {
      await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: { email, emailVerified: new Date() } }),
        prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: `${EMAIL_CHANGE_PREFIX}${userId}:` } } }),
      ]);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("CONFLICT", UNIVERSITY_EMAIL_UNAVAILABLE);
      throw error;
    }
    return ok(`Emails now go to ${email}.`, { email });
  });
}

// ─── Password change ─────────────────────────────────────────────────────────

export async function changePassword(
  userId: string,
  input: { currentPassword: unknown; password: unknown; confirm: unknown },
  /**
   * The browser or phone making the change stays signed in (#266, #269).
   * Every other web and mobile session ends.
   */
  keep: { webSessionId?: string | null; mobileSessionId?: string | null } = {}
): Promise<ServiceResult<{ sessionProof: string; sessionVersion: number }>> {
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
    // Every other web and mobile session ends at once (#160, #266). A
    // phone that made the change moves to the new version, so its refresh
    // token keeps working (#269).
    const keepMobile = keep.mobileSessionId ?? null;
    const sessionVersion = await prisma.$transaction(async (tx) => {
      const { sessionVersion } = await tx.user.update({
        where: { id: userId },
        data: { passwordHash, ...RAISE_SESSION_VERSION },
        select: { sessionVersion: true },
      });
      await tx.mobileSession.updateMany(endSessionsArgs(userId, "PASSWORD_CHANGED", keepMobile));
      await tx.webSession.updateMany(endSessionsArgs(userId, "PASSWORD_CHANGED", keep.webSessionId ?? null));
      if (keepMobile) {
        await tx.mobileSession.updateMany({ where: { id: keepMobile, userId, revokedAt: null }, data: { sessionVersion } });
      }
      return sessionVersion;
    });
    return ok("Password changed", { sessionProof: issueSessionProof(userId, sessionVersion), sessionVersion });
  });
}

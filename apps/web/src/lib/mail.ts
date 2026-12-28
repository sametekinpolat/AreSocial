import { istanbulTime } from "@/lib/istanbul-time";
import nodemailer from "nodemailer";
import { countEmail } from "@/lib/email-counter";
import { EmailNotSentError, smtpConfigured } from "@/lib/smtp";
import { supportEmail } from "@/lib/support";
import { TWO_FACTOR_LIMITS } from "@aresocial/shared/validations/two-factor";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

/** The longest one send may take, below the 15 seconds after which the app gives up on a request. */
const SEND_TIMEOUT_MS = 10_000;
/** The part of it for connecting. Shorter, to tell a server that is away from one that is slow to answer (#452). */
const CONNECT_TIMEOUT_MS = 5_000;
/** The port that is encrypted from the start. Others, like 587, switch to encryption with STARTTLS. */
const IMPLICIT_TLS_PORT = 465;

/**
 * Sends one email, or throws within SEND_TIMEOUT_MS (#404). Callers decide
 * what a failure means: tell the person, or log it when the email is only a
 * notice: those go through `sendEmailLater`, which tries again. Without SMTP config the link is only logged, for local testing.
 */
async function deliver({ to, subject, html, link }: { to: string; subject: string; html: string; link: string }) {
  // Without SMTP, log the link so it can be opened locally. Never log it when
  // real mail is sent: the links sign people in or reset their password.
  if (!smtpConfigured()) {
    console.log(`

-------------------------`);
    console.log(' Mock email "%s" dispatched to %s', subject, to);
    console.log(` Link: ${link}`);
    console.log(`-------------------------

`);
    return;
  }

  const port = Number(process.env.SMTP_PORT);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === IMPLICIT_TLS_PORT,
    requireTLS: true,
    connectionTimeout: CONNECT_TIMEOUT_MS,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM_EMAIL || '"AreSocial" <noreply@example.com>',
      to,
      subject,
      html,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
  } catch (error) {
    // Callers log this, so it holds only codes.
    const failure = new EmailNotSentError(error);
    if (failure.mayHaveCounted) void countEmail();
    throw failure;
  }
  // Not awaited: counting must not slow an email down.
  void countEmail();
}

/** A retry can send an email twice, and only the newest link works (#452). */
const NEWEST_LINK = "If you get this email more than once, use the newest one.";

/** The sign-up link. Opening it only shows the account; see signup-link.ts (#397). */
export const sendVerificationEmail = async (email: string, token: string, username: string | null, ttlMinutes: number) => {
  const link = `${APP_URL}/verify?token=${token}`;
  await deliver({
    to: email,
    subject: "Verify your email - AreSocial",
    link,
    html: `
        <h2>Welcome to AreSocial!</h2>
        <p>${username ? `The account <strong>u/${escapeHtml(username)}</strong> was` : "An account was"} created with this address. If that was you, open the link to verify your email and finish signing up.</p>
        <p><a href="${link}">Verify my email</a></p>
        <p>The link expires in ${ttlMinutes} minutes. If you didn't sign up, ignore this email, or open the link and choose “I didn't sign up”. ${NEWEST_LINK}</p>
      `,
  });
};

/**
 * Someone tried to register with an address that can't open an account: it
 * belongs to one, or to a deleted one whose record is still kept (#274).
 * Registration answers the same either way (#213), so the owner hears about
 * it here instead of the stranger learning the account exists. The text is
 * true for both cases.
 */
export const sendSignUpAttemptEmail = async (email: string) => {
  const link = `${APP_URL}/forgot-password`;
  await deliver({
    to: email,
    subject: "Someone tried to sign up with your email - AreSocial",
    link,
    html: `
        <h2>This address can't be used for a new account</h2>
        <p>Someone just tried to create a new AreSocial account with this email address. It belongs to an AreSocial account, or to one that was deleted.</p>
        <p>If you have an account, sign in with your username or your contact address. Forgot your password? <a href="${link}">Reset it here</a> with your contact address.</p>
        <p>If it wasn't you, you can ignore this email: nothing changed.</p>
      `,
  });
};

/** "u/ada" in an email; an account always has a username before it can ask for a link. */
const accountName = (username: string | null) => (username ? `u/${escapeHtml(username)}` : "Someone");

/** Links that change an account only show what they are for; the page has the buttons (#393). */
const NOT_YOU = "Opening the link changes nothing until you confirm there. If it wasn't you, ignore this email, or open the link and choose “I didn't ask for this”.";

/** Sent to the *new* address when someone changes their account email. */
export const sendEmailChangeEmail = async (email: string, token: string, username: string | null) => {
  const link = `${APP_URL}/confirm-email?token=${token}`;
  await deliver({
    to: email,
    subject: "Confirm your new email - AreSocial",
    link,
    html: `
        <h2>Confirm your new email</h2>
        <p><strong>${accountName(username)}</strong> asked to use this address for their AreSocial account. If that was you, log in and confirm it.</p>
        <p><a href="${link}">Review and confirm</a></p>
        <p>${NOT_YOU}</p>
      `,
  });
};

/** Staff verification (#138): sent to the staff address the user entered. */
export const sendStaffVerificationEmail = async (
  email: string,
  token: string,
  title: string,
  ttlHours: number,
  username: string | null
) => {
  const link = `${APP_URL}/verify-staff?token=${token}`;
  await deliver({
    to: email,
    subject: "Confirm your university staff email - AreSocial",
    link,
    html: `
        <h2>Confirm your staff email</h2>
        <p><strong>${accountName(username)}</strong> asked to show the title <strong>${escapeHtml(title)}</strong> on their AreSocial account, using this university staff address. If that was you, log in and confirm it.</p>
        <p><a href="${link}">Review and confirm</a></p>
        <p>The link expires in ${ttlHours} hours. ${NOT_YOU}</p>
      `,
  });
};

/** Password reset (#36). The token in the link is the only copy; the database keeps its hash. */
export const sendPasswordResetEmail = async (email: string, token: string, ttlMinutes: number) => {
  const link = `${APP_URL}/reset-password?token=${token}`;
  await deliver({
    to: email,
    subject: "Reset your password - AreSocial",
    link,
    html: `
        <h2>Reset your password</h2>
        <p>Someone asked to reset the password of the AreSocial account that uses this email. If that was you, choose a new password below.</p>
        <p><a href="${link}">Choose a new password</a></p>
        <p>The link works once and expires in ${ttlMinutes} minutes. If you didn't ask for this, ignore this email and your password stays the same. ${NEWEST_LINK}</p>
      `,
  });
};

/**
 * "Download your data" is ready (#157). Links to the settings page, never to
 * the file: downloading needs a signed-in session.
 */
export const sendDataExportReadyEmail = async (email: string, expiresAt: Date) => {
  const link = `${APP_URL}/settings/privacy`;
  const until = expiresAt.toUTCString();
  await deliver({
    to: email,
    subject: "Your data is ready to download - AreSocial",
    link,
    html: `
        <h2>Your data is ready</h2>
        <p>The copy of your AreSocial data you asked for is ready. Sign in and open Settings → Privacy to download it.</p>
        <p><a href="${link}">Open Settings → Privacy</a></p>
        <p>The download is available until ${until}. After that it is deleted, and you can ask for a new copy.</p>
        <p>If you didn't ask for this, change your password: someone else may be signed in to your account.</p>
      `,
  });
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Shown in the new sign-in email (#266). Labels and places come from the client and the GeoIP files, so they are escaped. */
export type SignInAlert = {
  /** "Chrome on Windows" or the phone's name. */
  label: string;
  kind: "web" | "mobile";
  at: Date;
  /** "Istanbul, Turkey · Turk Telekom · 88.230.10.4" (sessionOrigin). */
  origin: string;
  /** Raw single-use token for the "This wasn't me" link. */
  notMeToken: string;
  notMeDays: number;
  /** How the second step was passed (#348), when it was. */
  twoFactor?: SignInTwoFactorNote;
};

/** Said in the new sign-in email when the sign-in used a recovery code or remembered the device (#348). */
export type SignInTwoFactorNote = { recoveryCodesLeft?: number; deviceRemembered?: boolean };

function twoFactorLines(note: SignInTwoFactorNote | undefined): string {
  if (!note) return "";
  const lines: string[] = [];
  if (note.recoveryCodesLeft !== undefined) {
    const left = note.recoveryCodesLeft === 1 ? "1 recovery code" : `${note.recoveryCodesLeft} recovery codes`;
    lines.push(`A <strong>recovery code</strong> was used for this sign-in. You have ${left} left.`);
  }
  if (note.deviceRemembered) {
    lines.push(`This device will be <strong>remembered for ${TWO_FACTOR_LIMITS.trustedDeviceDays} days</strong>: it won't be asked for a two-factor code.`);
  }
  return lines.map((line) => `<p>${line}</p>`).join("");
}

/**
 * Every new sign-in, web or app (#160, #266): what signed in, from where,
 * and when. "This wasn't me" opens a confirmation page that works signed
 * out; nothing happens until its button is pressed, because mail scanners
 * open links.
 */
export const sendNewSignInEmail = async (email: string, alert: SignInAlert) => {
  const devices = `${APP_URL}/settings/account#devices`;
  const notMe = `${APP_URL}/security/not-me?token=${alert.notMeToken}`;
  const what = alert.kind === "web" ? "a web browser" : "the AreSocial app";
  await deliver({
    to: email,
    subject: `New sign-in from ${alert.label.replace(/[\r\n]/g, " ")} - AreSocial`,
    link: notMe,
    html: `
        <h2>New sign-in to your account</h2>
        <p>Your AreSocial account was just used to sign in on ${what}:</p>
        <p><strong>${escapeHtml(alert.label)}</strong><br>${escapeHtml(alert.origin)}<br>${istanbulTime(alert.at)}</p>
        <p>The location is approximate: it comes from the IP address.</p>
        ${twoFactorLines(alert.twoFactor)}
        <p>If this was you, there's nothing to do. You can see every sign-in in <a href="${devices}">Settings → Devices</a>.</p>
        <p>If it wasn't, someone else may know your password:</p>
        <p><a href="${notMe}">This wasn't me</a></p>
        <p>That link signs your account out everywhere, turns off your current password and sends you a link to choose a new one. It works for ${alert.notMeDays} days, even if you can't sign in.</p>
      `,
  });
};

/**
 * Stands for the further sign-ins of an account that had many within an hour
 * (#452), so that one account can't use up the day's emails.
 */
export const sendMoreSignInsEmail = async (email: string, alert: Pick<SignInAlert, "notMeToken" | "notMeDays">) => {
  const devices = `${APP_URL}/settings/account#devices`;
  const notMe = `${APP_URL}/security/not-me?token=${alert.notMeToken}`;
  await deliver({
    to: email,
    subject: "More new sign-ins to your account - AreSocial",
    link: notMe,
    html: `
        <h2>More new sign-ins to your account</h2>
        <p>Your AreSocial account was used to sign in many times within an hour. We won't email you about each further sign-in for now.</p>
        <p>If this was you, there's nothing to do. You can see every sign-in in <a href="${devices}">Settings → Devices</a>.</p>
        <p>If it wasn't, someone else may know your password:</p>
        <p><a href="${notMe}">This wasn't me</a></p>
        <p>That link signs your account out everywhere, turns off your current password and sends you a link to choose a new one. It works for ${alert.notMeDays} days, even if you can't sign in.</p>
      `,
  });
};

const longDate = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

/**
 * The account was scheduled for deletion (#144). Says when it happens and
 * how to cancel: signing in leads straight to "Cancel deletion".
 */
export const sendAccountDeletionRequestedEmail = async (email: string, scheduledAt: Date) => {
  const link = `${APP_URL}/login`;
  await deliver({
    to: email,
    subject: "Your account will be deleted - AreSocial",
    link,
    html: `
        <h2>Your account is scheduled for deletion</h2>
        <p>You asked us to delete your AreSocial account. It will be deleted for good on <strong>${longDate(scheduledAt)}</strong>.</p>
        <p>Changed your mind? Sign in before then and choose <strong>Cancel deletion</strong>. Everything will be back as it was.</p>
        <p><a href="${link}">Sign in to cancel</a></p>
        <p>If you didn't ask for this, sign in and cancel, then change your password: someone else may be signed in to your account.</p>
      `,
  });
};

/** A pending deletion was cancelled (#144). */
export const sendAccountDeletionCancelledEmail = async (email: string) => {
  const link = `${APP_URL}/`;
  await deliver({
    to: email,
    subject: "Your account won't be deleted - AreSocial",
    link,
    html: `
        <h2>Deletion cancelled</h2>
        <p>Your AreSocial account is no longer scheduled for deletion. Your profile, posts and comments are back as they were.</p>
        <p>If you didn't cancel it yourself, change your password: someone else may be signed in to your account.</p>
      `,
  });
};

/** The final deletion ran (#144): sent to the old address just before it's cleared. */
export const sendAccountDeletedEmail = async (email: string, hadUniversityAddress: boolean) => {
  const link = `${APP_URL}/`;
  await deliver({
    to: email,
    subject: "Your account has been deleted - AreSocial",
    link,
    html: `
        <h2>Your account has been deleted</h2>
        <p>As you asked, your AreSocial account is now deleted. Your profile, email address and sign-in methods are gone.</p>
        <p>${
          hadUniversityAddress
            ? "Your university address can't be used to open a new account while we keep a record of the deleted account. This can take years."
            : "You can sign up again with this address if it's still invited."
        }</p>
      `,
  });
};

/**
 * A sign-in method was added to or removed from the account (#147): a
 * connected provider, or a password. Links to Settings so an unexpected
 * change can be undone.
 */
export const sendSignInMethodEmail = async (email: string, change: { change: "added" | "removed"; method: string }) => {
  const link = `${APP_URL}/settings/account#sign-in-methods`;
  const method = escapeHtml(change.method);
  const verb = change.change === "added" ? "added to" : "removed from";
  await deliver({
    to: email,
    subject: `${change.method} was ${verb} your account - AreSocial`,
    link,
    html: `
        <h2>Your sign-in methods changed</h2>
        <p><strong>${method}</strong> was just ${verb} your AreSocial account.</p>
        <p>If this was you, there's nothing to do.</p>
        <p>If it wasn't, review your sign-in methods and change your password:</p>
        <p><a href="${link}">Open Settings → Account</a></p>
      `,
  });
};

/* ── Email address changes (#394) ──────────────────────────────────────── */

/** `newEmail` is partly hidden: this goes to the address the account had before. */
type EmailChangeNotice = { kind: "contact" | "membership"; newEmail: string };

const ADDRESS_NAME = { contact: "contact email", membership: "university email" } as const;

/**
 * To the current contact address, when someone asks to change an address of
 * the account. `notMeToken` is the "This wasn't me" link of the session that
 * asked (#266); it cancels the change (#395).
 */
export const sendEmailChangeRequestedEmail = async (email: string, change: EmailChangeNotice, notMeToken: string | null) => {
  const settings = `${APP_URL}/settings/account`;
  const notMe = notMeToken ? `${APP_URL}/security/not-me?token=${notMeToken}` : null;
  const name = ADDRESS_NAME[change.kind];
  await deliver({
    to: email,
    subject: `Someone asked to change your ${name} - AreSocial`,
    link: notMe ?? settings,
    html: `
        <h2>Someone asked to change your ${name}</h2>
        <p>Your AreSocial account's ${name} will change to <strong>${escapeHtml(change.newEmail)}</strong> once the link we sent there is confirmed.</p>
        <p>If this was you, there's nothing to do here.</p>
        ${
          notMe
            ? `<p>If it wasn't, someone else may be signed in to your account and know your password:</p><p><a href="${notMe}">This wasn't me</a></p><p>That link cancels the change, signs your account out everywhere, turns off your current password and sends you a link to choose a new one. Use it before the change is done.</p>`
            : `<p>If it wasn't, <a href="${APP_URL}/forgot-password">choose a new password</a> at once. That cancels the change.</p>`
        }
      `,
  });
};

/**
 * To the address that was the contact one until now, once the change is
 * done. No undo link: "This wasn't me" would send the password reset to the
 * new address, and the old mailbox may be the reason for the change.
 */
export const sendEmailChangedEmail = async (email: string, change: EmailChangeNotice & { contactMoved: boolean }) => {
  const settings = `${APP_URL}/settings/account`;
  const support = supportEmail();
  const name = ADDRESS_NAME[change.kind];
  const help = support ? ` If you can't get in, write to <a href="mailto:${escapeHtml(support)}">${escapeHtml(support)}</a>.` : "";
  await deliver({
    to: email,
    subject: `Your ${name} was changed - AreSocial`,
    link: settings,
    html: `
        <h2>Your ${name} was changed</h2>
        <p>Your AreSocial account's ${name} is now <strong>${escapeHtml(change.newEmail)}</strong>.</p>
        ${change.contactMoved ? "<p>Password resets and security emails go there from now on, not to this address.</p>" : ""}
        <p>If this was you, there's nothing to do.</p>
        ${
          change.contactMoved
            ? `<p>If it wasn't, sign in with your username at once, then change your password and your email in <a href="${settings}">Settings → Account</a>.${help}</p>`
            : `<p>If it wasn't, <a href="${APP_URL}/forgot-password">choose a new password</a> at once.${help}</p>`
        }
      `,
  });
};

/* ── Two-factor authentication (#348) ──────────────────────────────────── */

/** A code for the second step, or for confirming a change in Settings. The code is the only content: no link. */
export const sendTwoFactorCodeEmail = async (email: string, code: string) => {
  await deliver({
    to: email,
    subject: `${code} is your AreSocial code`,
    link: code,
    html: `
        <h2>Your AreSocial code</h2>
        <p style="font-size:24px;letter-spacing:4px"><strong>${code}</strong></p>
        <p>It works for ${TWO_FACTOR_LIMITS.emailCodeMinutes} minutes, once. A newer code replaces it.</p>
        <p>If you didn't ask for it, someone may know your password. <a href="${APP_URL}/forgot-password">Choose a new password</a>.</p>
      `,
  });
};

export type TwoFactorChange =
  | { change: "enabled" }
  | { change: "disabled" }
  | { change: "method_added"; method: string }
  | { change: "method_removed"; method: string }
  | { change: "recovery_codes_renewed" };

const TWO_FACTOR_CHANGE_TEXT: Record<TwoFactorChange["change"], (method: string) => { subject: string; body: string }> = {
  enabled: () => ({
    subject: "Two-factor authentication is on",
    body: "Two-factor authentication was turned on for your AreSocial account. Signing in now needs a code as well as your password. Your other devices were signed out.",
  }),
  disabled: () => ({
    subject: "Two-factor authentication is off",
    body: "Two-factor authentication was turned off for your AreSocial account. Signing in now needs only your password. Your other devices were signed out.",
  }),
  method_added: (method) => ({
    subject: `${method} was added to two-factor authentication`,
    body: `<strong>${method}</strong> can now be used for the second step when you sign in.`,
  }),
  method_removed: (method) => ({
    subject: `${method} was removed from two-factor authentication`,
    body: `<strong>${method}</strong> can no longer be used for the second step when you sign in.`,
  }),
  recovery_codes_renewed: () => ({
    subject: "New two-factor recovery codes",
    body: "A new set of recovery codes was made for your AreSocial account. The old codes no longer work.",
  }),
};

/**
 * A change to two-factor authentication. `notMeToken` is the "This wasn't
 * me" link of the session that made it (#266), when there is one.
 */
export const sendTwoFactorChangeEmail = async (email: string, change: TwoFactorChange, notMeToken: string | null) => {
  const method = "method" in change ? escapeHtml(change.method) : "";
  const text = TWO_FACTOR_CHANGE_TEXT[change.change](method);
  const settings = `${APP_URL}/settings/account#two-factor`;
  const notMe = notMeToken ? `${APP_URL}/security/not-me?token=${notMeToken}` : null;
  await deliver({
    to: email,
    subject: `${text.subject} - AreSocial`,
    link: notMe ?? settings,
    html: `
        <h2>${text.subject}</h2>
        <p>${text.body}</p>
        <p>If this was you, there's nothing to do. You can review it in <a href="${settings}">Settings → Account</a>.</p>
        ${
          notMe
            ? `<p>If it wasn't, someone else may be signed in to your account:</p><p><a href="${notMe}">This wasn't me</a></p><p>That link signs your account out everywhere, turns off your current password and sends you a link to choose a new one.</p>`
            : `<p>If it wasn't, <a href="${APP_URL}/forgot-password">choose a new password</a> at once.</p>`
        }
      `,
  });
};

/**
 * Too many wrong codes (#348): whoever tried knew the password, so the
 * email says to change it. The lock needs no action.
 */
export const sendTwoFactorLockedEmail = async (email: string) => {
  const reset = `${APP_URL}/forgot-password`;
  await deliver({
    to: email,
    subject: "Too many wrong two-factor codes - AreSocial",
    link: reset,
    html: `
        <h2>Too many wrong codes</h2>
        <p>Someone entered your AreSocial password correctly, then the wrong two-factor code too many times. The code step is locked for ${TWO_FACTOR_LIMITS.lockMinutes} minutes.</p>
        <p>If this was you, wait and try again.</p>
        <p>If it wasn't, your password is known to someone else. <a href="${reset}">Choose a new password</a>.</p>
      `,
  });
};

/** A global moderator asked to reset the account's 2FA (#348). The link cancels it, signed out. */
export const sendTwoFactorResetRequestedEmail = async (email: string, takesEffectAt: Date, cancelToken: string) => {
  const cancel = `${APP_URL}/security/two-factor-reset?token=${cancelToken}`;
  await deliver({
    to: email,
    subject: "Two-factor authentication will be reset - AreSocial",
    link: cancel,
    html: `
        <h2>Your two-factor authentication will be reset</h2>
        <p>After an identity check, the AreSocial team asked to turn off two-factor authentication on your account. It happens on <strong>${istanbulTime(takesEffectAt)}</strong>, and every device will be signed out then.</p>
        <p>If you asked for this, there's nothing to do.</p>
        <p>If you didn't, cancel it now:</p>
        <p><a href="${cancel}">Cancel the reset</a></p>
      `,
  });
};

/** The reset took effect (#348). */
export const sendTwoFactorResetDoneEmail = async (email: string) => {
  const settings = `${APP_URL}/settings/account#two-factor`;
  await deliver({
    to: email,
    subject: "Two-factor authentication was reset - AreSocial",
    link: settings,
    html: `
        <h2>Two-factor authentication was reset</h2>
        <p>Two-factor authentication is now off on your AreSocial account, and every device was signed out. Sign in with your password, then turn it on again in <a href="${settings}">Settings → Account</a>.</p>
      `,
  });
};

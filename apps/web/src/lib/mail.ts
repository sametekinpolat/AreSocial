import nodemailer from "nodemailer";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

/** Sends one email. Without SMTP config the link is only logged, for local testing. */
async function deliver({ to, subject, html, link }: { to: string; subject: string; html: string; link: string }) {
  const hasSmtpConfig = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASSWORD
  );

  // Without SMTP, log the link so it can be opened locally. Never log it when
  // real mail is sent: the links sign people in or reset their password.
  if (!hasSmtpConfig) {
    console.log(`

-------------------------`);
    console.log(' Mock email "%s" dispatched to %s', subject, to);
    console.log(` Link: ${link}`);
    console.log(`-------------------------

`);
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM_EMAIL || '"AreSocial" <noreply@arel-social.com>',
      to,
      subject,
      html,
    });
  } catch (err) {
    // Subjects can carry user-supplied text: pass it as an argument, never as the format string.
    console.error('Failed to send "%s". (Did you configure SMTP in .env?)', subject, err);
  }
}

export const sendVerificationEmail = async (email: string, token: string) => {
  const link = `${APP_URL}/verify?token=${token}`;
  await deliver({
    to: email,
    subject: "Verify your email - AreSocial",
    link,
    html: `
        <h2>Welcome to AreSocial!</h2>
        <p>Please click the link below to verify your email and activate your account.</p>
        <p><a href="${link}">Verify my email</a></p>
      `,
  });
};

/**
 * Someone tried to register with an address that already has an account
 * (#213). Registration answers the same either way, so the owner hears about
 * it here instead of the stranger learning the account exists.
 */
export const sendSignUpAttemptEmail = async (email: string) => {
  const link = `${APP_URL}/forgot-password`;
  await deliver({
    to: email,
    subject: "Someone tried to sign up with your email - AreSocial",
    link,
    html: `
        <h2>You already have an account</h2>
        <p>Someone just tried to create a new AreSocial account with this email address, which already has one.</p>
        <p>If that was you, sign in instead. Forgot your password? <a href="${link}">Reset it here</a>.</p>
        <p>If it wasn't you, you can ignore this email: nothing changed on your account.</p>
      `,
  });
};

/** Sent to the *new* address when someone changes their account email. */
export const sendEmailChangeEmail = async (email: string, token: string) => {
  const link = `${APP_URL}/confirm-email?token=${token}`;
  await deliver({
    to: email,
    subject: "Confirm your new email - AreSocial",
    link,
    html: `
        <h2>Confirm your new email</h2>
        <p>Someone asked to use this address for their AreSocial account. If that was you, confirm it below.</p>
        <p><a href="${link}">Use this email</a></p>
        <p>If it wasn't you, ignore this email and nothing will change.</p>
      `,
  });
};

/** Staff verification (#138): sent to the staff address the user entered. */
export const sendStaffVerificationEmail = async (email: string, token: string, title: string, ttlHours: number) => {
  const link = `${APP_URL}/verify-staff?token=${token}`;
  await deliver({
    to: email,
    subject: "Confirm your university staff email - AreSocial",
    link,
    html: `
        <h2>Confirm your staff email</h2>
        <p>Someone asked to show the title <strong>${escapeHtml(title)}</strong> on their AreSocial account, using this university staff address. If that was you, confirm it below.</p>
        <p><a href="${link}">Confirm and show my title</a></p>
        <p>The link expires in ${ttlHours} hours. If it wasn't you, ignore this email and nothing will change.</p>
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
        <p>The link works once and expires in ${ttlMinutes} minutes. If you didn't ask for this, ignore this email and your password stays the same.</p>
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
};

const istanbulTime = (date: Date) =>
  `${date.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" })} (Istanbul time)`;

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
        <p>If this was you, there's nothing to do. You can see every sign-in in <a href="${devices}">Settings → Devices</a>.</p>
        <p>If it wasn't, someone else may know your password:</p>
        <p><a href="${notMe}">This wasn't me</a></p>
        <p>That link signs your account out everywhere and sends you a link to choose a new password. It works for ${alert.notMeDays} days, even if you can't sign in.</p>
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
export const sendAccountDeletedEmail = async (email: string) => {
  const link = `${APP_URL}/`;
  await deliver({
    to: email,
    subject: "Your account has been deleted - AreSocial",
    link,
    html: `
        <h2>Your account has been deleted</h2>
        <p>As you asked, your AreSocial account is now deleted. Your profile, email address and sign-in methods are gone.</p>
        <p>You can sign up again with this email address at any time.</p>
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

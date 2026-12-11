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
    console.log(` Mock email "${subject}" dispatched to ${to}`);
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
    console.error(`Failed to send "${subject}". (Did you configure SMTP in .env?)`, err);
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

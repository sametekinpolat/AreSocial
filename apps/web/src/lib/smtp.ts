/** Whether real emails are sent. Without these settings, links are only logged for local work. */
export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

/** What nodemailer says about a failed send. */
type SmtpFailure = { code?: string; responseCode?: number; command?: string; syscall?: string };

/** These codes mean no message was handed over. The timeout is the one for connecting: a slow send ends with EABORT. */
const NOT_HANDED_OVER = ["EDNS", "ETIMEDOUT", "ETLS", "EAUTH"];

/**
 * A send that failed (#404). Holds only codes: the subject can hold a 2FA
 * code, and a server's reply can quote the message.
 */
export class EmailNotSentError extends Error {
  /** The mail server answered and said no. */
  readonly refused: boolean;
  /** It will never take this message or address, so trying again is pointless (#452). */
  readonly refusedForGood: boolean;
  /** The message may have been handed over, so it can count towards the daily limit. */
  readonly mayHaveCounted: boolean;

  constructor(failure: unknown) {
    const { code, responseCode, command, syscall } = (failure ?? {}) as SmtpFailure;
    super(`Email not sent (${[code, responseCode].filter(Boolean).join(" ") || "unknown error"})`);
    this.name = "EmailNotSentError";
    this.refused = responseCode !== undefined;
    this.refusedForGood = (responseCode ?? 0) >= 500 && (command === "RCPT TO" || code === "EMESSAGE");
    this.mayHaveCounted = !(syscall === "connect" || NOT_HANDED_OVER.includes(code ?? ""));
  }
}

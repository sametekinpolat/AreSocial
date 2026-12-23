import { z } from "zod";

/** Account deletion (#144): KVKK Art. 7 and 11, GDPR Art. 17. */
export const ACCOUNT_DELETION = {
  /** Days between the request and the final deletion; cancelling restores everything. */
  graceDays: 30,
  /** Accounts without a password confirm with an OAuth sign-in this recent. */
  reauthMinutes: 10,
} as const;

/**
 * Confirming the request: the account's username typed out, the password
 * (left out only by accounts without one), and whether to remove their
 * posts and comments too.
 */
export const DeletionRequestSchema = z.object({
  confirmUsername: z.string({ error: "Type your username to confirm." }).trim().min(1, "Type your username to confirm."),
  password: z.string().max(256).optional(),
  removeContent: z.boolean().default(false),
});

export type DeletionRequestInput = z.input<typeof DeletionRequestSchema>;

/**
 * The profile of an account waiting for deletion: the web page's placeholder,
 * and the message of the API's 404 for it, which the app shows the same way.
 */
export const ACCOUNT_BEING_DELETED = "This account is being deleted.";

/** The label on someone waiting for deletion in a community's moderator team (#409). */
export const ACCOUNT_BEING_DELETED_LABEL = "Account being deleted";

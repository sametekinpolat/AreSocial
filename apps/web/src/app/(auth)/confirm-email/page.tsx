import type { Metadata } from "next";
import { auth } from "@/auth";
import { confirmEmailChangeAction, refuseEmailChangeAction } from "@/actions/email-links";
import { EmailLinkConfirm } from "@/components/auth/email-link-confirm";
import { linkToken } from "@/lib/api/email-links";
import { checkEmailChange } from "@/lib/services/settings";

export const metadata: Metadata = { title: "Confirm email" };

/**
 * The link from an email change (#274). Only shows what the link is for: mail
 * scanners open links, so opening the page changes nothing (#393).
 */
export default async function ConfirmEmailPage(props: { searchParams: Promise<{ token?: string | string[] }> }) {
  const token = linkToken((await props.searchParams).token);
  const userId = (await auth())?.user?.id ?? null;
  const link = await checkEmailChange(token, userId);

  return (
    <EmailLinkConfirm
      link={link}
      token={token ?? ""}
      path="/confirm-email"
      signedIn={userId !== null}
      confirmAction={confirmEmailChangeAction}
      refuseAction={refuseEmailChangeAction}
    />
  );
}

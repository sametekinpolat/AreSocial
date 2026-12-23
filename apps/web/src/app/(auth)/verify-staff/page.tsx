import type { Metadata } from "next";
import { auth } from "@/auth";
import { confirmStaffVerificationAction, refuseStaffVerificationAction } from "@/actions/email-links";
import { EmailLinkConfirm } from "@/components/auth/email-link-confirm";
import { linkToken } from "@/lib/api/email-links";
import { checkStaffVerification } from "@/lib/services/staff-verification";

export const metadata: Metadata = { title: "Confirm staff email" };

/**
 * The link from the staff verification email (#138). Only shows what the link is for: mail
 * scanners open links, so opening the page changes nothing (#393).
 */
export default async function VerifyStaffPage(props: { searchParams: Promise<{ token?: string | string[] }> }) {
  const token = linkToken((await props.searchParams).token);
  const userId = (await auth())?.user?.id ?? null;
  const link = await checkStaffVerification(token, userId);

  return (
    <EmailLinkConfirm
      link={link}
      token={token ?? ""}
      path="/verify-staff"
      signedIn={userId !== null}
      confirmAction={confirmStaffVerificationAction}
      refuseAction={refuseStaffVerificationAction}
    />
  );
}

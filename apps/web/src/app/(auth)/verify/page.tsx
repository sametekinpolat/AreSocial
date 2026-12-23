import type { Metadata } from "next";
import { cookies } from "next/headers";
import { VerifyLink } from "@/components/auth/verify-link";
import { linkToken } from "@/lib/api/email-links";
import { checkSignUpLink } from "@/lib/services/signup-link";
import { SIGNUP_PROOF_COOKIE } from "@/lib/services/signup-proof";

export const metadata: Metadata = { title: "Verify email" };

/**
 * The sign-up link. Only shows what the link is for: mail scanners open
 * links, so opening the page changes nothing (#397). The browser that
 * registered continues straight in through a server action (#155); any other
 * asks for the account's password.
 */
export default async function VerifyPage(props: { searchParams: Promise<{ token?: string | string[] }> }) {
  const token = linkToken((await props.searchParams).token);
  const proof = (await cookies()).get(SIGNUP_PROOF_COOKIE)?.value;
  const link = await checkSignUpLink(token, proof);

  return <VerifyLink key={token} token={token ?? ""} link={link} />;
}

import type { Metadata } from "next";
import { cookies } from "next/headers";
import { verifyEmailToken } from "@/lib/services/account";
import { SIGNUP_PROOF_COOKIE } from "@/lib/services/signup-proof";
import { VerifyContinue } from "@/components/auth/verify-continue";
import { VerifyStatus } from "@/components/auth/verify-status";

export const metadata: Metadata = { title: "Verify email" };

export default async function VerifyPage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await props.searchParams;

  // The browser that registered continues straight in (#155). A page render
  // can't set the session cookie, so the page hands over to a server action
  // and changes nothing itself.
  const hasProof = (await cookies()).has(SIGNUP_PROOF_COOKIE);
  if (token && hasProof) return <VerifyContinue token={token} />;

  // Any other browser, or a mail scanner: verify only.
  return <VerifyStatus result={await verifyEmailToken(token)} />;
}

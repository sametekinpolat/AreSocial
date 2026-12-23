import type { Metadata } from "next";
import { CheckEmail } from "@/components/auth/check-email";

export const metadata: Metadata = { title: "Check your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; sent?: string; signup?: string }>;
}) {
  const { email = null, sent, signup } = await searchParams;
  // `signup=1`: this browser just registered and holds the sign-up proof, so
  // the page can notice the email being verified (#306). Logging in
  // unverified has no proof: nothing to watch.
  return <CheckEmail email={email} failed={sent === "0"} watch={signup === "1"} />;
}

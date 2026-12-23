"use client";

import { useState } from "react";
import type { SignUpLinkDetails } from "@aresocial/shared/email-links";
import { VerifyConfirm } from "@/components/auth/verify-confirm";
import { VerifyContinue } from "@/components/auth/verify-continue";
import { VerifyStatus } from "@/components/auth/verify-status";

/**
 * What /verify shows for a sign-up link. The first answer is kept: signing in
 * sets cookies, so the page re-renders with a used link while the step below
 * is still finishing.
 */
export function VerifyLink(props: { token: string; link: { ok: true; data: SignUpLinkDetails } | { ok: false; error: string } }) {
  const [link] = useState(props.link);
  if (!link.ok) return <VerifyStatus result={link} />;
  if (link.data.sameDevice) return <VerifyContinue token={props.token} />;
  if (link.data.verified) return <VerifyStatus result={{ ok: true, alreadyVerified: true }} />;
  return <VerifyConfirm token={props.token} username={link.data.username} />;
}

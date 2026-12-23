"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/section-card";
import { TWO_FACTOR_PROMPT_COOKIE, TWO_FACTOR_PROMPT_DAYS } from "@/lib/two-factor/prompt-cookie";

export function ProtectAccountCard({ userId }: { userId: string }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  function dismiss() {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${TWO_FACTOR_PROMPT_COOKIE}=${userId}; Max-Age=${TWO_FACTOR_PROMPT_DAYS * 86_400}; Path=/; SameSite=Lax${secure}`;
    setDismissed(true);
  }

  return (
    <SectionCard
      icon={<ShieldCheck />}
      title="Protect your account"
      description="Your role gives you more access than most, so your account is worth more to someone who steals your password. Turn on two-factor authentication to ask for a code too."
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={dismiss}>
          Not now
        </Button>
        <Button asChild size="sm">
          <Link href="/settings/account#two-factor">Set it up</Link>
        </Button>
      </div>
    </SectionCard>
  );
}

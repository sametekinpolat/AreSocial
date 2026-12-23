import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** In place of the moderation tools for a global moderator without an authenticator app (#349). */
export function TwoFactorPrompt() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:py-8">
      <EmptyState
        icon={<ShieldCheck />}
        title="Set up two-factor authentication"
        description="Global moderators need an authenticator app before they can use the moderation tools. It takes about a minute."
        action={
          <Button asChild>
            <Link href="/settings/account#two-factor">Set it up</Link>
          </Button>
        }
      />
    </div>
  );
}

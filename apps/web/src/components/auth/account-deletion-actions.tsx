"use client";

import { useState, useTransition } from "react";
import { Loader2, LogOut, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { cancelAccountDeletionAction, signOutFromDeletionAction } from "@/actions/account-deletion";
import { callAction } from "@/lib/call-action";

/** Cancel deletion and Sign out, on the pending-deletion screen (#144). */
export function AccountDeletionActions() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const cancel = () => {
    setError(null);
    // eslint-disable-next-line no-restricted-syntax -- changes what this account may open: another page could show the old state
    startTransition(async () => {
      const result = await callAction(() => cancelAccountDeletionAction());
      if (result?.error) setError(result.error);
    });
  };

  const signOut = () => {
    setError(null);
    // eslint-disable-next-line no-restricted-syntax -- signs out: another page could open for the wrong account
    startTransition(async () => {
      // Redirects to the login page when it works.
      const result = await callAction(() => signOutFromDeletionAction());
      if (result) setError(result.error);
    });
  };

  return (
    <div className="space-y-3">
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button block size="lg" onClick={cancel} disabled={isPending}>
        {isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />}
        Cancel deletion
      </Button>
      <Button block size="lg" variant="outline" onClick={signOut} disabled={isPending}>
        <LogOut /> Sign out
      </Button>
    </div>
  );
}

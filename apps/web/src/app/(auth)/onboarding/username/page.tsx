"use client";

import { useState, useTransition } from "react";
import { signOut, useSession } from "next-auth/react";
import { AtSign, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { AuthShell } from "@/components/auth/auth-shell";
import { UsernameField, usernameBlocked, useUsernameAvailability } from "@/components/auth/username-field";
import { chooseUsernameAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";

/**
 * Where accounts whose username broke the rules added in #140 pick a new
 * one. The route guard sends them here until they do.
 */
export default function ChooseUsernamePage() {
  const { data: session, update } = useSession();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  /** The username is saved, but the last step failed: only that step runs again (#370). */
  const [saved, setSaved] = useState(false);
  const [username, setUsername] = useState("");
  const availability = useUsernameAvailability(username);
  const canSubmit = availability.status !== "idle" && !usernameBlocked(availability) && !isPending;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    const formData = new FormData(e.currentTarget);

    // eslint-disable-next-line no-restricted-syntax -- changes the signed-in name: another page would send you back here
    startTransition(async () => {
      if (!saved) {
        const result = await callAction(() => chooseUsernameAction(formData));
        if (result?.error) {
          setError(result.error);
          return;
        }
      }
      // update() re-reads the account (session-version.ts), which clears
      // mustChooseUsername and stores the new name in the token. If that
      // fails, a fresh sign-in does the same.
      const updated = await update({});
      if (!updated?.user || updated.user.mustChooseUsername) {
        const failed = await callAction(() => signOut({ callbackUrl: "/login" }));
        if (failed) {
          setSaved(true);
          setError(`Your new username is saved. ${failed.error}`);
        }
        return;
      }
      // Full page load: the client router may have cached "/" as a redirect
      // to this page while the token still required a new name (see #134).
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
      window.location.assign("/");
    });
  }

  const current = session?.user?.username;

  return (
    <AuthShell
      icon={<AtSign />}
      title="Choose a new username"
      description={
        current
          ? `Usernames now use only lowercase letters, numbers and underscores, and “${current}” doesn't fit. Pick a new one to continue. Your posts and comments stay yours.`
          : "Usernames now use only lowercase letters, numbers and underscores. Pick a new one to continue."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}

        <UsernameField value={username} onChange={setUsername} status={availability} disabled={isPending || saved} />

        <Button type="submit" size="md" disabled={!canSubmit} className="w-full">
          {isPending ? (
            <>
              <Loader2 className="animate-spin" /> Saving…
            </>
          ) : (
            saved ? "Continue" : "Save username"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}

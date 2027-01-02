"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Crown, Download, Loader2, ShieldOff, Trash2, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/ui/section-card";
import { Switch } from "@/components/ui/switch";
import { ProviderIcon } from "@/components/auth/provider-icons";
import { OAUTH_PROVIDER_INFO, type OAuthProvider } from "@/lib/auth-providers";
import { PasswordInput } from "@/components/auth/password-input";
import { reauthenticateAction, requestAccountDeletionAction } from "@/actions/account-deletion";
import { callAction } from "@/lib/call-action";
import type { CommunityHandOver, DeletionPlan } from "@/lib/services/account-deletion";
import { ACCOUNT_DELETION } from "@aresocial/shared/validations/account-deletion";

/** The "Delete account" entry at the bottom of Settings → Account (#144). */
export function DeleteAccountCard() {
  return (
    <SectionCard
      tone="danger"
      icon={<Trash2 />}
      title="Delete account"
      description={`Your account is deleted ${ACCOUNT_DELETION.graceDays} days after you ask. You can cancel any time before then.`}
      action={
        <Button asChild variant="danger" size="sm">
          <Link href="/settings/account/delete">Delete account…</Link>
        </Button>
      }
    />
  );
}

function handOverText(c: CommunityHandOver) {
  if (!c.newOwner) return "You're its only member, so it will be closed: it stays readable, and nothing new can be posted.";
  const who = c.newOwner.username ? `u/${c.newOwner.username}` : "another member";
  return c.via === "moderator" ? `Goes to ${who}, its longest-serving moderator.` : `Goes to ${who}, its longest-standing member.`;
}

/**
 * Settings → Account → Delete account (#144): what happens, the choice to
 * remove posts and comments too, and the confirmation.
 */
export function DeleteAccountForm({
  plan,
  recentlySignedIn,
  reauthProviders,
}: {
  plan: DeletionPlan;
  recentlySignedIn: boolean;
  /** Linked providers that can confirm an account without a password (#38). */
  reauthProviders: OAuthProvider[];
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [removeContent, setRemoveContent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const blocked = plan.isLastGlobalModerator;
  const needsReauth = !plan.hasPassword && !recentlySignedIn;
  const canSubmit =
    !isPending && !blocked && !needsReauth && username.trim().length > 0 && (!plan.hasPassword || password.length > 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    // eslint-disable-next-line no-restricted-syntax -- signs out: another page could open for the wrong account
    startTransition(async () => {
      const result = await callAction(() =>
        requestAccountDeletionAction({
          confirmUsername: username,
          password: plan.hasPassword ? password : undefined,
          removeContent,
        })
      );
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-4">
      <SectionCard icon={<UserX />} tone="danger" title="What happens when you delete your account">
        <ul className="list-disc space-y-2 pl-5 text-sm text-fg-muted">
          <li>
            You&apos;re signed out everywhere. Your account is deleted for good after{" "}
            <strong className="text-fg">{ACCOUNT_DELETION.graceDays} days</strong>. Until then, log in and choose{" "}
            <strong className="text-fg">Cancel deletion</strong> to get everything back as it was.
          </li>
          <li>
            Your posts and comments stay, shown with the author as <strong className="text-fg">[deleted]</strong>, unless you
            choose to remove them below. Replies from other people stay either way.
          </li>
          <li>
            Removed posts, comments and photos are not erased at once: like any deleted post, they are kept privately for
            investigations until the evidence retention period ends.
          </li>
          <li>Your username can&apos;t be taken by anyone else afterwards.</li>
          <li>
            If you have a university address, it can&apos;t be used to open a new account while we keep a record of the
            deleted one. This can take years.
          </li>
        </ul>
        <p className="mt-3 text-sm text-fg-muted">
          Want a copy first?{" "}
          <Link href="/settings/privacy" className="inline-flex items-center gap-1 font-semibold text-tint-text hover:underline">
            <Download className="size-3.5" /> Download your data
          </Link>
          . Wait for your copy before you delete your account.
        </p>
      </SectionCard>

      {plan.communities.length > 0 && (
        <SectionCard
          icon={<Crown />}
          title="Communities you own"
          description="They pass to someone else as soon as you confirm. Cancelling later doesn't give them back."
        >
          <ul className="divide-y divide-line">
            {plan.communities.map((c) => (
              <li key={c.id} className="py-2 first:pt-0 last:pb-0">
                <p className="text-sm font-semibold">c/{c.name}</p>
                <p className="text-xs text-fg-subtle">{handOverText(c)}</p>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {plan.isGlobalModerator && (
        <InlineAlert tone={blocked ? "danger" : "info"}>
          <ShieldOff className="mr-1 inline size-4" />
          {blocked
            ? "You're the last global moderator. Make someone else a global moderator before deleting your account."
            : "You'll step down as a global moderator as soon as you confirm. Cancelling later doesn't give the role back."}
        </InlineAlert>
      )}

      <SectionCard tone="danger" icon={<Trash2 />} title="Confirm">
        <form onSubmit={submit} className="space-y-4">
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}

          <label className="flex items-start justify-between gap-4">
            <span>
              <span className="block text-sm font-semibold">Also remove my posts and comments</span>
              <span className="block text-xs text-fg-subtle">
                Your posts disappear for everyone, and your comments show as [removed] so replies keep their place.
              </span>
            </span>
            <Switch
              checked={removeContent}
              onCheckedChange={setRemoveContent}
              aria-label="Also remove my posts and comments"
              disabled={isPending}
            />
          </label>

          <Field id="confirmUsername" label={`Type your username${plan.username ? ` (${plan.username})` : ""} to confirm`}>
            <Input
              id="confirmUsername"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isPending || blocked}
            />
          </Field>

          {plan.hasPassword ? (
            <Field id="deletePassword" label="Your password">
              <PasswordInput
                id="deletePassword"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isPending || blocked}
              />
            </Field>
          ) : needsReauth ? (
            <div className="space-y-2">
              <p className="text-sm text-fg-muted">
                Your account has no password, so confirm by signing in again with a linked account. You then have{" "}
                {ACCOUNT_DELETION.reauthMinutes} minutes to finish.
              </p>
              <div className="flex flex-wrap gap-2">
                {reauthProviders.map((provider) => (
                  <Button
                    key={provider}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      // eslint-disable-next-line no-restricted-syntax -- leaves for the sign-in provider
                      startTransition(async () => {
                        const result = await callAction(() => reauthenticateAction(provider));
                        if (result.error) setError(result.error);
                      })
                    }
                  >
                    <ProviderIcon provider={provider} /> Sign in with {OAUTH_PROVIDER_INFO[provider].label} again
                  </Button>
                ))}
              </div>
              {reauthProviders.length === 0 && (
                <InlineAlert tone="danger">
                  None of your linked sign-in methods is available right now. Set a password in Settings → Account, then come back.
                </InlineAlert>
              )}
            </div>
          ) : (
            <InlineAlert tone="success">You signed in again just now, so you can confirm.</InlineAlert>
          )}

          <div className="flex justify-end gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/settings/account">Keep my account</Link>
            </Button>
            <Button type="submit" variant="danger" size="sm" disabled={!canSubmit}>
              {isPending && <Loader2 className="animate-spin" />}
              Delete my account
            </Button>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}

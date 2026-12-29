"use client";

import { useState } from "react";
import { Loader2, Search, ShieldCheck, UserRound } from "lucide-react";
import { TWO_FACTOR_LIMITS } from "@aresocial/shared/validations/two-factor";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { HandleInput } from "@/components/ui/handle-input";
import { InlineAlert } from "@/components/ui/inline-alert";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useConfirm } from "@/hooks/use-confirm";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { cancelTwoFactorResetAction, lookUpAccountAction, requestTwoFactorResetAction } from "@/actions/moderated-accounts";
import { callAction } from "@/lib/call-action";
import { formatDateTime } from "@aresocial/shared/event-time";
import type { ModeratedAccount } from "@/lib/services/two-factor";

/** Finds an account by username, for the things only a global moderator can do to it (#349). */
export function AccountsScreen() {
  const [query, setQuery] = useState("");
  const [account, setAccount] = useState<ModeratedAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, send] = useSend();

  function load(username: string) {
    setError(null);
    send(async () => {
      const result = await callAction(() => lookUpAccountAction(username));
      if (!result.ok) setError(result.error);
      // A failed request says nothing about the account, so the one shown stays (#370).
      if (!("requestFailed" in result)) setAccount(result.ok ? result.data : null);
    });
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:py-8">
      <PageHeader
        back={{ href: "/moderation", label: "Mod tools" }}
        title="Accounts"
        description="Help someone who has lost access. Every change is logged."
      />
      <div className="space-y-5">
        <SectionCard icon={<Search />} title="Find an account">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              load(query);
            }}
          >
            <Field id="account-username" label="Username" className="min-w-48 flex-1">
              <HandleInput id="account-username" value={query} onChange={(e) => setQuery(e.target.value)} required />
            </Field>
            <Button type="submit" disabled={isPending || !query.trim()}>
              {isPending && <Loader2 className="animate-spin" />}
              Find
            </Button>
          </form>
          {error && (
            <InlineAlert tone="danger" className="mt-3">
              {error}
            </InlineAlert>
          )}
        </SectionCard>
        {account && <TwoFactorReset key={account.id} account={account} onChanged={() => load(account.username)} />}
      </div>
    </div>
  );
}

function TwoFactorReset({ account, onChanged }: { account: ModeratedAccount; onChanged: () => void }) {
  const [note, setNote] = useState("");
  const [error, setError] = useFormError("The two-factor reset wasn't changed.");
  const [isPending, send] = useSend();
  const { isArmed, confirm } = useConfirm();
  const { enabled, pendingResetAt } = account.twoFactor;

  function request(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm("reset")) return;
    setError(null);
    send(async () => {
      const result = await callAction(() => requestTwoFactorResetAction(account.id, note));
      if (!result.ok) return setError(result.error);
      setNote("");
      toast.success(result.message);
      onChanged();
    });
  }

  function cancel() {
    if (!confirm("cancel")) return;
    setError(null);
    send(async () => {
      const result = await callAction(() => cancelTwoFactorResetAction(account.id));
      if (!result.ok) return setError(result.error);
      toast.success(result.message);
      onChanged();
    });
  }

  return (
    <>
      <SectionCard icon={<UserRound />} title="Account">
        <div className="flex items-center gap-3">
          <Avatar name={account.username} src={account.image} size="md" />
          <div className="min-w-0">
            <p className="truncate font-semibold">u/{account.username}</p>
            {account.name && <p className="truncate text-sm text-fg-muted">{account.name}</p>}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        icon={<ShieldCheck />}
        title="Two-factor authentication"
        action={<Chip tone={enabled ? "success" : "neutral"}>{enabled ? "On" : "Off"}</Chip>}
      >
        {error && (
          <InlineAlert tone="danger" className="mb-4">
            {error}
          </InlineAlert>
        )}
        {!enabled ? (
          <p className="text-sm text-fg-muted">This account signs in without a code, so there is nothing to reset.</p>
        ) : pendingResetAt ? (
          <div className="space-y-3">
            <InlineAlert tone="info">It will be reset on {formatDateTime(pendingResetAt)}. The account was emailed a link to cancel.</InlineAlert>
            <div className="flex justify-end">
              <Button variant={isArmed("cancel") ? "danger" : "outline"} size="sm" onClick={cancel} disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                {isArmed("cancel") ? "Tap again to cancel the reset" : "Cancel the reset"}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={request} className="space-y-4">
            <p className="text-sm text-fg-muted">
              For someone who lost every way to get a code and every recovery code. Check who they are first. The reset takes effect
              after {TWO_FACTOR_LIMITS.resetDelayHours} hours: two-factor authentication turns off and every device is signed out.
              Until then the account can cancel it from an email.
            </p>
            <Field
              id="identity-check"
              label="How did you check who they are?"
              hint="Kept in the moderation log. Don't write ID numbers."
              count={note.length}
              max={TWO_FACTOR_LIMITS.resetNoteMax}
            >
              <Textarea
                id="identity-check"
                rows={3}
                required
                maxLength={TWO_FACTOR_LIMITS.resetNoteMax}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={isPending}
              />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="danger" size="sm" disabled={isPending || !note.trim()}>
                {isPending && <Loader2 className="animate-spin" />}
                {isArmed("reset")
                  ? `Tap again: resets in ${TWO_FACTOR_LIMITS.resetDelayHours} hours`
                  : "Reset two-factor authentication"}
              </Button>
            </div>
          </form>
        )}
      </SectionCard>
    </>
  );
}

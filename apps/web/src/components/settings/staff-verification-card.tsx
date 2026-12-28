"use client";

import * as React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/ui/section-card";
import { toast } from "@/components/ui/toast";
import { UserBadge } from "@/components/ui/user-badge";
import { BadgePicker } from "@/components/badges/badge-picker";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import {
  cancelStaffVerificationAction,
  changeStaffTitleAction,
  requestStaffVerificationAction,
} from "@/actions/badges";
import { callAction } from "@/lib/call-action";
import type { StaffVerificationState } from "@/lib/services/staff-verification";
import { BADGE_LIMITS } from "@aresocial/shared/badges";

type Pickable = StaffVerificationState["titles"][number] & { id: string };

/**
 * Settings → Account "University staff" card (#138). Unverified users pick a
 * title and prove a staff email; verified users can switch titles. There is
 * deliberately no way to remove the title here: only moderators revoke.
 */
export function StaffVerificationCard({ state }: { state: StaffVerificationState }) {
  const titles = state.titles.filter((t): t is Pickable => t.id !== null);
  const description = "Show students that you work at the university. Your staff email is never shown publicly.";

  if (state.current) {
    return (
      <SectionCard icon={<GraduationCap />} title="University staff" description={description}>
        <ChangeTitle current={state.current} titles={titles} />
      </SectionCard>
    );
  }
  if (!state.enabled) {
    return (
      <SectionCard icon={<GraduationCap />} title="University staff" description={description}>
        <p className="text-sm text-fg-muted">
          Staff verification isn&apos;t available right now. If you work at the university, ask a moderator to add your title.
        </p>
      </SectionCard>
    );
  }
  return (
    <SectionCard icon={<GraduationCap />} title="University staff" description={description}>
      <VerifyForm state={state} titles={titles} />
    </SectionCard>
  );
}

function VerifyForm({ state, titles }: { state: StaffVerificationState; titles: Pickable[] }) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const [badgeId, setBadgeId] = useState<string | null>(state.pending?.badgeId ?? null);
  const [email, setEmail] = useState("");
  const [error, setError] = useFormError("Your staff title wasn't requested.");
  const domains = state.domains.map((d) => `@${d}`).join(", ");

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!badgeId) return setError("Pick your title.");
    send(async () => {
      const result = await callAction(() => requestStaffVerificationAction({ badgeId, email }));
      if (!result.ok) return setError(result.error);
      setError(null);
      setEmail("");
      toast.fromResult({ success: result.message });
      router.refresh();
    });
  }

  function cancel() {
    send(async () => {
      const result = await callAction(() => cancelStaffVerificationAction());
      toast.fromResult(result.ok ? { success: result.message } : { error: result.error });
      if (!("requestFailed" in result)) router.refresh();
    });
  }

  if (!titles.length) {
    return <p className="text-sm text-fg-muted">There are no staff titles to choose from yet.</p>;
  }

  return (
    <div className="space-y-4">
      {state.pending && (
        <div className="flex flex-wrap items-center gap-2">
          <InlineAlert tone="info" className="flex-1">
            Check <strong>{state.pending.email}</strong> for a confirmation link. Your title shows once you confirm it there.
          </InlineAlert>
          <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={isPending}>
            Cancel request
          </Button>
        </div>
      )}
      <form onSubmit={submit} className="space-y-4">
        <BadgePicker badges={titles} value={badgeId} onChange={setBadgeId} label="Your title" />
        <Field
          id="staff-email"
          label={state.pending ? "Use a different staff email" : "Staff email"}
          error={error ?? undefined}
          hint={`Use your university address (${domains}). If it's your verified account email, your title shows right away.`}
        >
          <Input
            id="staff-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={`name${state.domains[0] ? `@${state.domains[0]}` : "@university.edu"}`}
            maxLength={BADGE_LIMITS.staffEmailMax}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isPending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "staff-email-error" : undefined}
          />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!email.trim() || !badgeId || isPending}>
            {isPending ? <Loader2 className="animate-spin" /> : <MailCheck />}
            Verify
          </Button>
        </div>
      </form>
    </div>
  );
}

function ChangeTitle({ current, titles }: { current: NonNullable<StaffVerificationState["current"]>; titles: Pickable[] }) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const [badgeId, setBadgeId] = useState<string | null>(current.id);
  const choices = titles.some((t) => t.id === current.id) || !current.id ? titles : [{ ...current, id: current.id } as Pickable, ...titles];

  function save() {
    if (!badgeId) return;
    send(async () => {
      const result = await callAction(() => changeStaffTitleAction(badgeId));
      toast.fromResult(result.ok ? { success: result.message } : { error: result.error });
      if (result.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-sm">
        <span className="font-semibold">Your title</span>
        <UserBadge badge={current} variant="full" />
      </div>
      {current.selfVerified ? (
        <>
          <BadgePicker badges={choices} value={badgeId} onChange={setBadgeId} label="Change your title" />
          <div className="flex justify-end">
            <Button type="button" size="sm" onClick={save} disabled={isPending || !badgeId || badgeId === current.id}>
              {isPending && <Loader2 className="animate-spin" />}
              Save title
            </Button>
          </div>
        </>
      ) : (
        <p className="text-sm text-fg-muted">A moderator gave you this title. Ask a moderator if it needs to change.</p>
      )}
      <p className="text-xs text-fg-subtle">Only moderators can remove a staff title.</p>
    </div>
  );
}

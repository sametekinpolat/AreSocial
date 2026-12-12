"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Link2, Loader2, LogOut, Mail, MailCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { IconBadge } from "@/components/ui/icon-badge";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { RelativeTime } from "@/components/ui/relative-time";
import { SectionCard } from "@/components/ui/section-card";
import { toast } from "@/components/ui/toast";
import { GithubIcon } from "@/components/auth/oauth-buttons";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { useConfirm } from "@/hooks/use-confirm";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import {
  cancelEmailChangeAction,
  changePasswordAction,
  requestEmailChangeAction,
  revokeAllMobileSessionsAction,
  revokeMobileSessionAction,
} from "@/actions/settings";
import type { AccountSettings as AccountSettingsData } from "@/lib/services/settings";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";

type Props = Pick<
  AccountSettingsData,
  "username" | "name" | "email" | "emailVerified" | "pendingEmail" | "hasPassword" | "linkedProviders" | "mobileDevices"
>;

const PROVIDERS: Record<string, { label: string; icon: React.ReactNode }> = {
  github: { label: "GitHub", icon: <GithubIcon /> },
};
const providerInfo = (id: string) =>
  PROVIDERS[id] ?? { label: id.charAt(0).toUpperCase() + id.slice(1), icon: <Link2 /> };

export function AccountSettings({ settings }: { settings: Props }) {
  return (
    <>
      <EmailCard email={settings.email} verified={settings.emailVerified !== null} pending={settings.pendingEmail} />
      <PasswordCard settings={settings} />
      <LinkedAccountsCard hasPassword={settings.hasPassword} providers={settings.linkedProviders} />
      <DevicesCard devices={settings.mobileDevices} />
    </>
  );
}

/* ── Email ───────────────────────────────────────────────────────────────── */

function EmailCard({ email, verified, pending }: { email: string | null; verified: boolean; pending: string | null }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await requestEmailChangeAction(formData);
      setError(result.error ?? null);
      if (result.error) return;
      setValue("");
      toast.fromResult(result);
      router.refresh();
    });
  }

  function cancel() {
    startTransition(async () => {
      const result = await cancelEmailChangeAction();
      toast.fromResult(result);
      router.refresh();
    });
  }

  return (
    <SectionCard icon={<Mail />} title="Email" description="Where we send sign-in and account emails.">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface-2 px-3 py-2.5">
        <span className="min-w-0 truncate text-sm font-semibold">{email ?? "No email"}</span>
        {email && <Chip tone={verified ? "success" : "warning"}>{verified ? "Verified" : "Not verified"}</Chip>}
      </div>

      {pending && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <InlineAlert tone="info" className="flex-1">
            Check <strong>{pending}</strong> for a confirmation link. Your current email keeps working until you open it.
          </InlineAlert>
          <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={isPending}>
            Cancel change
          </Button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <Field
          id="new-email"
          label={pending ? "Use a different email" : "New email"}
          error={error ?? undefined}
          hint="We'll send a link to the new address. Nothing changes until you open it."
        >
          <Input
            id="new-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={isPending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "new-email-error" : undefined}
          />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!value.trim() || isPending}>
            {isPending ? <Loader2 className="animate-spin" /> : <MailCheck />}
            Send link
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

/* ── Password ────────────────────────────────────────────────────────────── */

function PasswordCard({ settings }: { settings: Props }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const strength = usePasswordStrength(password, {
    userInputs: [settings.username, settings.email, settings.name],
  });

  if (!settings.hasPassword) {
    const via = settings.linkedProviders.map((p) => providerInfo(p).label).join(" or ") || "a linked account";
    return (
      <SectionCard
        icon={<KeyRound />}
        iconTone="neutral"
        title="Password"
        description={`You sign in with ${via}, so there's no password to change.`}
      />
    );
  }

  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = current.length > 0 && strength.acceptable && confirm === password && !isPending;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await changePasswordAction(formData);
      setError(result.error ?? null);
      if (result.error) return;
      setCurrent("");
      setPassword("");
      setConfirm("");
      toast.fromResult(result);
    });
  }

  return (
    <SectionCard icon={<KeyRound />} title="Password" description="Confirm your current password to set a new one.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        {/* Lets password managers attach the new password to the right account. */}
        <input type="text" name="username" autoComplete="username" value={settings.username ?? ""} readOnly hidden />

        <Field id="currentPassword" label="Current password">
          <PasswordInput
            id="currentPassword"
            name="currentPassword"
            autoComplete="current-password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            disabled={isPending}
          />
        </Field>

        <Field id="password" label="New password">
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={AUTH_LIMITS.passwordMin}
            maxLength={AUTH_LIMITS.passwordMax}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isPending}
            aria-describedby="password-strength"
          />
        </Field>
        <PasswordStrengthMeter id="password-strength" password={password} state={strength} />

        <Field id="confirm" label="Confirm new password" error={mismatch ? "Passwords don't match yet." : undefined}>
          <PasswordInput
            id="confirm"
            name="confirm"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={isPending}
            aria-invalid={mismatch || undefined}
            aria-describedby={mismatch ? "confirm-error" : undefined}
          />
        </Field>

        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!canSubmit}>
            {isPending && <Loader2 className="animate-spin" />}
            Change password
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

/* ── Linked accounts ─────────────────────────────────────────────────────── */

function LinkedAccountsCard({ hasPassword, providers }: { hasPassword: boolean; providers: string[] }) {
  const rows = [
    ...(hasPassword ? [{ id: "credentials", label: "Email & password", icon: <KeyRound /> }] : []),
    ...providers.map((id) => ({ id, ...providerInfo(id) })),
  ];

  return (
    <SectionCard icon={<Link2 />} title="Sign-in methods" description="Ways you can sign in to this account.">
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
            <IconBadge tone="neutral" size="sm" className="[&_svg]:size-4">
              {row.icon}
            </IconBadge>
            <span className="flex-1 text-sm font-semibold">{row.label}</span>
            <Chip tone="success">Connected</Chip>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/* ── Devices ─────────────────────────────────────────────────────────────── */

const PLATFORM_LABEL: Record<Props["mobileDevices"][number]["platform"], string> = { IOS: "iOS", ANDROID: "Android" };

/**
 * Phones signed in to the app (#160). Sessions don't expire, so this is where
 * a lost or unknown device gets signed out. The new-sign-in email links here.
 */
function DevicesCard({ devices }: { devices: Props["mobileDevices"] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const { isArmed, confirm } = useConfirm();

  function run(key: string, action: () => ReturnType<typeof revokeAllMobileSessionsAction>) {
    if (!confirm(key)) return;
    setBusy(key);
    startTransition(async () => {
      toast.fromResult(await action());
      setBusy(null);
      router.refresh();
    });
  }

  const allArmed = isArmed("all");
  const signOutAll =
    devices.length > 1 ? (
      <Button
        variant={allArmed ? "danger" : "ghost"}
        size="sm"
        onClick={() => run("all", revokeAllMobileSessionsAction)}
        disabled={isPending}
      >
        {busy === "all" ? <Loader2 className="animate-spin" /> : <LogOut />}
        {allArmed ? "Tap again to sign out all" : "Sign out all"}
      </Button>
    ) : undefined;

  return (
    <SectionCard
      id="devices"
      className="scroll-mt-20"
      icon={<Smartphone />}
      title="Devices"
      description="Phones signed in with the AreSocial app. If you don't recognise one, sign it out and change your password."
      action={signOutAll}
    >
      {devices.length === 0 ? (
        <p className="text-sm text-fg-muted">No phones are signed in.</p>
      ) : (
        <ul className="divide-y divide-line">
          {devices.map((device) => {
            const armed = isArmed(device.id);
            return (
              <li key={device.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <IconBadge tone="neutral" size="sm" className="[&_svg]:size-4">
                  <Smartphone />
                </IconBadge>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{device.deviceName}</p>
                  <p className="text-xs text-fg-muted">
                    {PLATFORM_LABEL[device.platform]} · active <RelativeTime date={device.lastUsedAt} suffix /> · signed in{" "}
                    <RelativeTime date={device.createdAt} suffix />
                  </p>
                </div>
                <Button
                  variant={armed ? "danger" : "ghost"}
                  size="sm"
                  onClick={() => run(device.id, () => revokeMobileSessionAction(device.id))}
                  disabled={isPending}
                  aria-label={armed ? `Tap again to sign out ${device.deviceName}` : `Sign out ${device.deviceName}`}
                >
                  {busy === device.id ? <Loader2 className="animate-spin" /> : <LogOut />}
                  {armed ? "Tap again" : "Sign out"}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

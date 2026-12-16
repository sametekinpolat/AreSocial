"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Link2, Loader2, LogOut, Mail, MailCheck, Monitor, Smartphone } from "lucide-react";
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
  endOtherSessionsAction,
  endSessionAction,
} from "@/actions/settings";
import { addPasswordAction, connectProviderAction, disconnectProviderAction } from "@/actions/sign-in-methods";
import type { AccountSettings as AccountSettingsData } from "@/lib/services/settings";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { sessionOrigin, type DeviceSession } from "@aresocial/shared/sessions";

type Props = Pick<
  AccountSettingsData,
    | "username"
  | "name"
  | "email"
  | "emailVerified"
  | "pendingEmail"
  | "hasPassword"
  | "linkedProviders"
  | "availableProviders"
  | "devices"
>;

const PROVIDERS: Record<string, { label: string; icon: React.ReactNode }> = {
  github: { label: "GitHub", icon: <GithubIcon /> },
};
const providerInfo = (id: string) =>
  PROVIDERS[id] ?? { label: id.charAt(0).toUpperCase() + id.slice(1), icon: <Link2 /> };

/** From the URL after a Connect round trip (#147): `?connected=1` or `?signInError=<Auth.js code>`. */
export type ConnectOutcome = { connected?: boolean; signInError?: string | null };

export function AccountSettings({ settings, connect = {} }: { settings: Props; connect?: ConnectOutcome }) {
  return (
    <>
      <EmailCard email={settings.email} verified={settings.emailVerified !== null} pending={settings.pendingEmail} />
      <PasswordCard settings={settings} />
      <LinkedAccountsCard
        hasPassword={settings.hasPassword}
        providers={settings.linkedProviders}
        available={settings.availableProviders}
        outcome={connect}
      />
      <DevicesCard devices={settings.devices} />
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

  if (!settings.hasPassword) return <AddPasswordCard settings={settings} />;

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

/** Messages for Auth.js errors that bring a failed Connect back here (auth.config.ts). */
const CONNECT_ERRORS: Record<string, string> = {
  OAuthAccountNotLinked:
    "That account is already connected to a different AreSocial account. Sign in with it to use that account, or disconnect it there first.",
  AccessDenied: "The sign-in was cancelled or refused, so nothing was connected.",
};

/**
 * Ways to sign in (#147). Connected providers can be disconnected, as long
 * as one way to sign in is left; providers this deployment offers can be
 * connected. Every change sends a security email.
 */
function LinkedAccountsCard({
  hasPassword,
  providers,
  available,
  outcome,
}: {
  hasPassword: boolean;
  providers: string[];
  available: string[];
  outcome: ConnectOutcome;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const { isArmed, confirm } = useConfirm();

  const signInError = outcome.signInError ?? null;
  const connectError = signInError ? (CONNECT_ERRORS[signInError] ?? "Connecting that account didn't work. Please try again.") : null;
  const justConnected = Boolean(outcome.connected) && !signInError;

  const methods = (hasPassword ? 1 : 0) + providers.length;
  const notConnected = available.filter((p) => !providers.includes(p));

  function connect(provider: string) {
    setBusy(provider);
    startTransition(async () => {
      // Redirects to the provider when it works.
      const result = await connectProviderAction(provider);
      if (result?.error) toast.fromResult(result);
      setBusy(null);
    });
  }

  function disconnect(provider: string) {
    if (!confirm(provider)) return;
    setBusy(provider);
    startTransition(async () => {
      toast.fromResult(await disconnectProviderAction(provider));
      setBusy(null);
      router.refresh();
    });
  }

  return (
    <SectionCard
      id="sign-in-methods"
      className="scroll-mt-20"
      icon={<Link2 />}
      title="Sign-in methods"
      description="Ways you can sign in to this account. Keep more than one, in case you lose access to one."
    >
      {connectError && (
        <InlineAlert tone="danger" className="mb-3">
          {connectError}
        </InlineAlert>
      )}
      {justConnected && (
        <InlineAlert tone="success" className="mb-3">
          Connected. You can now sign in with it too.
        </InlineAlert>
      )}
      <ul className="divide-y divide-line">
        {hasPassword && (
          <MethodRow icon={<KeyRound />} label="Email & password">
            <Chip tone="success">Connected</Chip>
          </MethodRow>
        )}
        {providers.map((id) => {
          const { label, icon } = providerInfo(id);
          const last = methods <= 1;
          const armed = isArmed(id);
          return (
            <MethodRow key={id} icon={icon} label={label}>
              <Chip tone="success">Connected</Chip>
              {last ? (
                <span className="text-xs text-fg-muted">Only way to sign in</span>
              ) : (
                <Button
                  variant={armed ? "danger" : "ghost"}
                  size="sm"
                  onClick={() => disconnect(id)}
                  disabled={isPending}
                  aria-label={armed ? `Tap again to disconnect ${label}` : `Disconnect ${label}`}
                >
                  {busy === id && <Loader2 className="animate-spin" />}
                  {armed ? "Tap again to disconnect" : "Disconnect"}
                </Button>
              )}
            </MethodRow>
          );
        })}
        {notConnected.map((id) => {
          const { label, icon } = providerInfo(id);
          return (
            <MethodRow key={id} icon={icon} label={label}>
              <Button variant="outline" size="sm" onClick={() => connect(id)} disabled={isPending} aria-label={`Connect ${label}`}>
                {busy === id && <Loader2 className="animate-spin" />}
                Connect
              </Button>
            </MethodRow>
          );
        })}
      </ul>
    </SectionCard>
  );
}

function MethodRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <IconBadge tone="neutral" size="sm" className="[&_svg]:size-4">
        {icon}
      </IconBadge>
      <span className="flex-1 text-sm font-semibold">{label}</span>
      {children}
    </li>
  );
}

/** For accounts that sign in only with a provider: add a password as a second way in (#147). */
function AddPasswordCard({ settings }: { settings: Props }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const strength = usePasswordStrength(password, {
    userInputs: [settings.username, settings.email, settings.name],
  });
  const via = settings.linkedProviders.map((p) => providerInfo(p).label).join(" or ") || "a linked account";
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = strength.acceptable && confirm === password && !isPending;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await addPasswordAction(formData);
      setError(result.error ?? null);
      if (result.error) return;
      setPassword("");
      setConfirm("");
      toast.fromResult(result);
      router.refresh();
    });
  }

  return (
    <SectionCard
      icon={<KeyRound />}
      title="Set a password"
      description={`You sign in with ${via}. A password lets you sign in with your email or username too.`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <input type="text" name="username" autoComplete="username" value={settings.username ?? ""} readOnly hidden />

        <Field id="new-password" label="Password">
          <PasswordInput
            id="new-password"
            name="password"
            autoComplete="new-password"
            required
            minLength={AUTH_LIMITS.passwordMin}
            maxLength={AUTH_LIMITS.passwordMax}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isPending}
            aria-describedby="new-password-strength"
          />
        </Field>
        <PasswordStrengthMeter id="new-password-strength" password={password} state={strength} />

        <Field id="new-confirm" label="Confirm password" error={mismatch ? "Passwords don't match yet." : undefined}>
          <PasswordInput
            id="new-confirm"
            name="confirm"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={isPending}
            aria-invalid={mismatch || undefined}
          />
        </Field>

        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!canSubmit}>
            {isPending && <Loader2 className="animate-spin" />}
            Set password
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

/* ── Devices ─────────────────────────────────────────────────────────────── */

/**
 * Every browser and phone signed in to the account (#160, #266), with where
 * it was last used from (from its IP address only). Sessions only end when
 * signed out, so this is where an unknown one gets ended; the new sign-in
 * email links here.
 */
function DevicesCard({ devices }: { devices: DeviceSession[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const { isArmed, confirm } = useConfirm();

  function run(key: string, action: () => ReturnType<typeof endOtherSessionsAction>) {
    if (!confirm(key)) return;
    setBusy(key);
    startTransition(async () => {
      toast.fromResult(await action());
      setBusy(null);
      router.refresh();
    });
  }

  const others = devices.filter((device) => !device.current).length;
  const allArmed = isArmed("all");
  const signOutAll =
    others > 0 ? (
      <Button
        variant={allArmed ? "danger" : "ghost"}
        size="sm"
        onClick={() => run("all", endOtherSessionsAction)}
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
      description="Browsers and phones signed in to your account. Locations are approximate and come from the IP address. If you don't recognise one, sign it out and change your password."
      action={signOutAll}
    >
      {devices.length === 0 ? (
        <p className="text-sm text-fg-muted">Nothing else is signed in.</p>
      ) : (
        <ul className="divide-y divide-line">
          {devices.map((device) => {
            const key = `${device.kind}:${device.id}`;
            const armed = isArmed(key);
            return (
              <li key={key} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <IconBadge tone="neutral" size="sm" className="[&_svg]:size-4">
                  {device.kind === "web" ? <Monitor /> : <Smartphone />}
                </IconBadge>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate text-sm font-semibold">
                    <span className="truncate">{device.label}</span>
                    {device.current && <Chip>This device</Chip>}
                  </p>
                  <p className="text-xs text-fg-muted">
                    {device.kind === "mobile" && device.platform ? `${device.platform} · ` : ""}
                    active <RelativeTime date={device.lastUsedAt} suffix /> · signed in{" "}
                    <RelativeTime date={device.createdAt} suffix />
                  </p>
                  <p className="truncate text-xs text-fg-muted">{sessionOrigin(device)}</p>
                </div>
                {!device.current && (
                  <Button
                    variant={armed ? "danger" : "ghost"}
                    size="sm"
                    onClick={() => run(key, () => endSessionAction(device.kind, device.id))}
                    disabled={isPending}
                    aria-label={armed ? `Tap again to sign out ${device.label}` : `Sign out ${device.label}`}
                  >
                    {busy === key ? <Loader2 className="animate-spin" /> : <LogOut />}
                    {armed ? "Tap again" : "Sign out"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { GraduationCap, KeyRound, Link2, Loader2, LogOut, Mail, MailCheck, Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { IconBadge } from "@/components/ui/icon-badge";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { RelativeTime } from "@/components/ui/relative-time";
import { SectionCard } from "@/components/ui/section-card";
import { toast } from "@/components/ui/toast";
import { ProviderIcon } from "@/components/auth/provider-icons";
import { OAUTH_PROVIDER_INFO, isOAuthProvider } from "@/lib/auth-providers";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { useConfirm } from "@/hooks/use-confirm";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import {
  cancelEmailChangeAction,
  cancelMembershipChangeAction,
  changePasswordAction,
  chooseUniversityContactAction,
  requestMembershipChangeAction,
  requestEmailChangeAction,
  endOtherSessionsAction,
  endSessionAction,
} from "@/actions/settings";
import { addPasswordAction, connectProviderAction, disconnectProviderAction } from "@/actions/sign-in-methods";
import { callAction } from "@/lib/call-action";
import { IdentityProofFields, useIdentityProof } from "@/components/settings/identity-proof";
import { TrustedDevices } from "@/components/settings/trusted-devices";
import { TwoFactorCard } from "@/components/settings/two-factor-card";
import type { AccountSettings as AccountSettingsData } from "@/lib/services/settings";
import type { TrustedDeviceItem, TwoFactorStatus } from "@aresocial/shared/api";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { universityEmailMessage } from "@aresocial/shared/university";
import { SET_PASSWORD_BEFORE_CONNECT, SET_PASSWORD_FIRST } from "@aresocial/shared/two-factor";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { sessionOrigin, type DeviceSession } from "@aresocial/shared/sessions";

type Props = Pick<
  AccountSettingsData,
    | "username"
  | "name"
  | "email"
  | "emailVerified"
  | "pendingEmail"
  | "universityEmail"
  | "universityEmailVerifiedAt"
  | "pendingUniversityEmail"
  | "contactIsUniversity"
  | "onlyUniversityEmail"
  | "hasPassword"
  | "linkedProviders"
  | "availableProviders"
  | "devices"
>;

/** Label and icon from the shared provider list (#38); a provider since removed from it still shows. */
const providerInfo = (id: string): { label: string; icon: React.ReactNode } =>
  isOAuthProvider(id)
    ? { label: OAUTH_PROVIDER_INFO[id].label, icon: <ProviderIcon provider={id} /> }
    : { label: id.charAt(0).toUpperCase() + id.slice(1), icon: <Link2 /> };

/** From the URL after a Connect round trip (#147): `?connected=1` or `?signInError=<Auth.js code>`. */
export type ConnectOutcome = { connected?: boolean; signInError?: string | null };

export function AccountSettings({
  settings,
  connect = {},
  universityDomains,
  twoFactor,
  trustedDevices,
}: {
  settings: Props;
  connect?: ConnectOutcome;
  /** The allowed university domains (#274), from the server's config. */
  universityDomains: string[];
  twoFactor: TwoFactorStatus;
  /** Devices that skip the two-factor code (#349). */
  trustedDevices: TrustedDeviceItem[];
}) {
  const twoFactorMethods = twoFactor.methods.map((m) => m.method);
  const universityProven = settings.universityEmail !== null && settings.universityEmailVerifiedAt !== null;
  return (
    <>
      <ContactEmailCard
        email={settings.email}
        verified={settings.emailVerified !== null}
        pending={settings.pendingEmail}
        universityEmail={settings.universityEmail}
        canUseUniversity={universityProven && !settings.contactIsUniversity}
        contactIsUniversity={settings.contactIsUniversity}
        onlyUniversityEmail={settings.onlyUniversityEmail}
        hasPassword={settings.hasPassword}
        twoFactorMethods={twoFactorMethods}
      />
      <UniversityEmailCard
        email={settings.universityEmail}
        verified={settings.universityEmailVerifiedAt !== null}
        pending={settings.pendingUniversityEmail}
        domains={universityDomains}
        hasPassword={settings.hasPassword}
        twoFactorMethods={twoFactorMethods}
      />
      <PasswordCard settings={settings} />
      <TwoFactorCard status={twoFactor} hasPassword={settings.hasPassword} />
      <LinkedAccountsCard
        hasPassword={settings.hasPassword}
        twoFactorMethods={twoFactorMethods}
        providers={settings.linkedProviders}
        available={settings.availableProviders}
        outcome={connect}
      />
      <DevicesCard devices={settings.devices} trusted={trustedDevices} />
    </>
  );
}

/* ── Changing an address (#394) ──────────────────────────────────────────── */

/**
 * The new address and "Send link", shared by both email cards. Once an
 * address is typed it asks for the password, and a code when 2FA is on.
 */
function AddressForm({
  id,
  label,
  hint,
  placeholder,
  hasPassword,
  twoFactorMethods,
  disabled,
  send,
  onSent,
  onCancel,
}: {
  id: string;
  label: string;
  hint: string;
  placeholder: string;
  hasPassword: boolean;
  twoFactorMethods: TwoFactorMethodName[];
  disabled?: boolean;
  send: typeof requestEmailChangeAction;
  onSent?: () => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [isPending, sendForm] = useSend();
  const [error, setError] = useFormError("Your email change wasn't requested.");
  const [value, setValue] = useState("");
  const proof = useIdentityProof(twoFactorMethods);
  const busy = disabled || isPending;

  if (!hasPassword) return <InlineAlert tone="info">{SET_PASSWORD_FIRST}</InlineAlert>;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!value.trim() || !proof.ready || busy) return;
    setError(null);
    sendForm(async () => {
      const result = await callAction(() =>
        send({
          email: value,
          password: proof.password,
          ...(twoFactorMethods.length > 0 ? { code: proof.code } : {}),
        })
      );
      if (result.error) {
        setError(result.error);
      } else {
        setValue("");
        proof.reset();
        onSent?.();
        toast.fromResult(result);
      }
      // After an error too: 2FA may have been turned on since the page loaded.
      if (!("requestFailed" in result)) router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Field id={id} label={label} hint={hint}>
        <Input
          id={id}
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={placeholder}
          required
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={busy}
        />
      </Field>
      {value.trim() && <IdentityProofFields id={id} proof={proof} disabled={busy} onChange={() => setError(null)} />}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!value.trim() || !proof.ready || busy}>
          {isPending ? <Loader2 className="animate-spin" /> : <MailCheck />}
          Send link
        </Button>
      </div>
    </form>
  );
}

/* ── University email (#274) ─────────────────────────────────────────────── */

/**
 * The membership address: proves the account belongs to the university.
 * Read-only; it can only move to another university address, proven again
 * by a link (a student who becomes staff, for example).
 */
function UniversityEmailCard({
  email,
  verified,
  pending,
  domains,
  hasPassword,
  twoFactorMethods,
}: {
  email: string | null;
  verified: boolean;
  pending: string | null;
  domains: string[];
  hasPassword: boolean;
  twoFactorMethods: TwoFactorMethodName[];
}) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const [changing, setChanging] = useState(!email);

  function cancel() {
    send(async () => {
      const result = await callAction(() => cancelMembershipChangeAction());
      toast.fromResult(result);
      if (!("requestFailed" in result)) router.refresh();
    });
  }

  return (
    <SectionCard
      icon={<GraduationCap />}
      title="University email"
      description="Shows your account belongs to the university. It isn't shown to anyone else."
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface-2 px-3 py-2.5">
        <span className="min-w-0 truncate text-sm font-semibold">{email ?? "No university email yet"}</span>
        {email && <Chip tone={verified ? "success" : "warning"}>{verified ? "Confirmed" : "Not confirmed"}</Chip>}
      </div>

      {pending && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <InlineAlert tone="info" className="flex-1">
            Check <strong>{pending}</strong> for a confirmation link. Your current university email stays until you confirm it there.
          </InlineAlert>
          <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={isPending}>
            Cancel change
          </Button>
        </div>
      )}

      {changing ? (
        <AddressForm
          id="new-university-email"
          label={email ? "New university email" : "Your university email"}
          hint={`${universityEmailMessage(domains)} We'll send a link to it.`}
          placeholder={`you@${domains[0] ?? "university.edu"}`}
          hasPassword={hasPassword}
          twoFactorMethods={twoFactorMethods}
          disabled={isPending}
          send={requestMembershipChangeAction}
          onSent={() => setChanging(false)}
          onCancel={email ? () => setChanging(false) : undefined}
        />
      ) : (
        <div className="flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => setChanging(true)}>
            Change to another university address
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

/* ── Contact email (#274) ────────────────────────────────────────────────── */

/**
 * Where emails go and the address you can sign in with: the university
 * address, or a personal one confirmed by a link. A personal address keeps
 * a way back in after the university mailbox closes.
 */
function ContactEmailCard({
  email,
  verified,
  pending,
  universityEmail,
  canUseUniversity,
  contactIsUniversity,
  onlyUniversityEmail,
  hasPassword,
  twoFactorMethods,
}: {
  email: string | null;
  verified: boolean;
  pending: string | null;
  universityEmail: string | null;
  /** The university address is proven, and isn't the contact address now. */
  canUseUniversity: boolean;
  contactIsUniversity: boolean;
  onlyUniversityEmail: boolean;
  hasPassword: boolean;
  twoFactorMethods: TwoFactorMethodName[];
}) {
  const router = useRouter();
  const { update } = useSession();
  const [isPending, send] = useSend();

  function cancel() {
    send(async () => {
      const result = await callAction(() => cancelEmailChangeAction());
      toast.fromResult(result);
      if (!("requestFailed" in result)) router.refresh();
    });
  }

  function pickUniversity() {
    send(async () => {
      const result = await callAction(() => chooseUniversityContactAction());
      toast.fromResult(result);
      if (result.error) return;
      // The top bar and menus read the address from the session.
      await update({});
      router.refresh();
    });
  }

  return (
    <SectionCard
      icon={<Mail />}
      title="Contact email"
      description="Sign in with it or your username. Password resets and security emails go here."
    >
      {onlyUniversityEmail && (
        <InlineAlert tone="info" className="mb-4">
          Your university email is your only email, and it may close after you graduate. Add a personal email, or connect
          a sign-in below, so you can always get back in.
        </InlineAlert>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface-2 px-3 py-2.5">
        <span className="min-w-0 truncate text-sm font-semibold">{email ?? "No email"}</span>
        <span className="flex flex-wrap items-center gap-1.5">
          {email && contactIsUniversity && <Chip tone="neutral">University</Chip>}
          {email && <Chip tone={verified ? "success" : "warning"}>{verified ? "Verified" : "Not verified"}</Chip>}
        </span>
      </div>

      {canUseUniversity && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 text-sm text-fg-muted">
            Use <strong className="text-fg">{universityEmail}</strong> instead.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={pickUniversity} disabled={isPending}>
            Use my university email
          </Button>
        </div>
      )}

      {pending && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <InlineAlert tone="info" className="flex-1">
            Check <strong>{pending}</strong> for a confirmation link. Your current email keeps working until you confirm it there.
          </InlineAlert>
          <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={isPending}>
            Cancel change
          </Button>
        </div>
      )}

      <AddressForm
        id="new-email"
        label={pending ? "Use a different personal email" : contactIsUniversity ? "Add a personal email" : "New personal email"}
        hint="Any address you read. We'll send it a link. Nothing changes until you confirm it there."
        placeholder="you@example.com"
        hasPassword={hasPassword}
        twoFactorMethods={twoFactorMethods}
        disabled={isPending}
        send={requestEmailChangeAction}
      />
    </SectionCard>
  );
}

/* ── Password ────────────────────────────────────────────────────────────── */

function PasswordCard({ settings }: { settings: Props }) {
  const [isPending, send] = useSend();
  const [error, setError] = useFormError("Your password wasn't changed.");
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
    send(async () => {
      const result = await callAction(() => changePasswordAction(formData));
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
  // CONNECT_NOT_CONFIRMED (#392): the sign-in didn't start here, or took too long.
  ConnectNotConfirmed: "Nothing was connected. Choose Connect below and confirm with your password.",
};

/**
 * Ways to sign in (#147). Connected providers can be disconnected, as long
 * as one way to sign in is left; providers this deployment offers can be
 * connected, after the password and a code when 2FA is on (#392). Every
 * change sends a security email.
 */
function LinkedAccountsCard({
  hasPassword,
  twoFactorMethods,
  providers,
  available,
  outcome,
}: {
  hasPassword: boolean;
  twoFactorMethods: TwoFactorMethodName[];
  providers: string[];
  available: string[];
  outcome: ConnectOutcome;
}) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const [busy, setBusy] = useState<string | null>(null);
  const { isArmed, confirm } = useConfirm();
  /** The provider whose Connect was pressed: its row asks for the password. */
  const [connecting, setConnecting] = useState<string | null>(null);

  const signInError = outcome.signInError ?? null;
  const connectError = signInError ? (CONNECT_ERRORS[signInError] ?? "Connecting that account didn't work. Please try again.") : null;
  const justConnected = Boolean(outcome.connected) && !signInError;

  const methods = (hasPassword ? 1 : 0) + providers.length;
  const notConnected = available.filter((p) => !providers.includes(p));

  function disconnect(provider: string) {
    if (!confirm(provider)) return;
    setBusy(provider);
    send(async () => {
      const result = await callAction(() => disconnectProviderAction(provider));
      toast.fromResult(result);
      setBusy(null);
      if (!("requestFailed" in result)) router.refresh();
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
              {connecting === id ? (
                <ConnectForm
                  provider={id}
                  label={label}
                  hasPassword={hasPassword}
                  twoFactorMethods={twoFactorMethods}
                  onCancel={() => setConnecting(null)}
                />
              ) : (
                <Button variant="outline" size="sm" onClick={() => setConnecting(id)} disabled={isPending} aria-label={`Connect ${label}`}>
                  Connect
                </Button>
              )}
            </MethodRow>
          );
        })}
      </ul>
    </SectionCard>
  );
}

/** The password, and a code when 2FA is on, before going to the provider (#392). */
function ConnectForm({
  provider,
  label,
  hasPassword,
  twoFactorMethods,
  onCancel,
}: {
  provider: string;
  label: string;
  hasPassword: boolean;
  twoFactorMethods: TwoFactorMethodName[];
  onCancel: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const proof = useIdentityProof(twoFactorMethods);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!proof.ready || isPending) return;
    setError(null);
    // eslint-disable-next-line no-restricted-syntax -- leaves for the sign-in provider
    startTransition(async () => {
      // Redirects to the provider when it works.
      const result = await callAction(() =>
        connectProviderAction(provider, {
          password: proof.password,
          ...(twoFactorMethods.length > 0 ? { code: proof.code } : {}),
        })
      );
      if (!result?.error) return;
      setError(result.error);
      // 2FA may have been turned on since the page loaded.
      if (!("requestFailed" in result)) router.refresh();
    });
  }

  const cancel = (
    <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={isPending}>
      Cancel
    </Button>
  );

  if (!hasPassword) {
    return (
      <div className="basis-full space-y-3">
        <InlineAlert tone="info">{SET_PASSWORD_BEFORE_CONNECT}</InlineAlert>
        <div className="flex justify-end">{cancel}</div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="basis-full space-y-3">
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <IdentityProofFields id={`connect-${provider}`} proof={proof} disabled={isPending} onChange={() => setError(null)} />
      <div className="flex justify-end gap-2">
        {cancel}
        <Button type="submit" size="sm" disabled={!proof.ready || isPending}>
          {isPending && <Loader2 className="animate-spin" />}
          Continue to {label}
        </Button>
      </div>
    </form>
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
  const [isPending, send] = useSend();
  const [error, setError] = useFormError("Your password wasn't set.");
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
    send(async () => {
      const result = await callAction(() => addPasswordAction(formData));
      setError(result.error ?? null);
      if (result.error) return;
      setPassword("");
      setConfirm("");
      toast.fromResult(result);
      if (!("requestFailed" in result)) router.refresh();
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
function DevicesCard({ devices, trusted }: { devices: DeviceSession[]; trusted: TrustedDeviceItem[] }) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const [busy, setBusy] = useState<string | null>(null);
  const { isArmed, confirm } = useConfirm();

  function run(key: string, action: () => ReturnType<typeof endOtherSessionsAction>) {
    if (!confirm(key)) return;
    setBusy(key);
    send(async () => {
      const result = await callAction(action);
      toast.fromResult(result);
      setBusy(null);
      if (!("requestFailed" in result)) router.refresh();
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
      <TrustedDevices devices={trusted} />
    </SectionCard>
  );
}

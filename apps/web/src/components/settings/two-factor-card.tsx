"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Mail, ShieldCheck, Smartphone } from "lucide-react";
import type { TwoFactorStatus } from "@aresocial/shared/api";
import { TWO_FACTOR_METHODS, type TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { IconBadge } from "@/components/ui/icon-badge";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RelativeTime } from "@/components/ui/relative-time";
import { SectionCard } from "@/components/ui/section-card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { PasswordInput } from "@/components/auth/password-input";
import { CodeInput, defaultCodeSource, TwoFactorCodeField, type CodeSource } from "@/components/auth/two-factor-code-field";
import { RecoveryCodes } from "@/components/settings/recovery-codes";
import { useMediaQuery } from "@/hooks/use-media-query";
import { istanbulTime } from "@/lib/istanbul-time";
import {
  cancelOwnTwoFactorResetAction,
  confirmTwoFactorMethodAction,
  disableTwoFactorAction,
  emailTwoFactorCodeAction,
  removeTwoFactorMethodAction,
  renewRecoveryCodesAction,
  startTwoFactorMethodAction,
  type TwoFactorProof,
  type TwoFactorResult,
} from "@/actions/two-factor";

const METHOD: Record<TwoFactorMethodName, { label: string; icon: typeof Mail; add: string }> = {
  totp: { label: "Authenticator app", icon: Smartphone, add: "Add an authenticator app" },
  email: { label: "Email codes", icon: Mail, add: "Add email codes" },
};

/** From here on, the card suggests making new recovery codes. */
const FEW_RECOVERY_CODES = 3;

/** What the open sheet is for. */
type Task =
  | { kind: "add"; methods: TwoFactorMethodName[] }
  | { kind: "remove"; method: TwoFactorMethodName }
  | { kind: "codes" }
  | { kind: "off" };

/** Settings → Account → Two-factor authentication (#349). */
export function TwoFactorCard({ status, hasPassword }: { status: TwoFactorStatus; hasPassword: boolean }) {
  const router = useRouter();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [open, setOpen] = useState(false);
  const [task, setTask] = useState<Task | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const used = status.methods.map((m) => m.method);
  const missing = TWO_FACTOR_METHODS.filter((m) => !used.includes(m));

  function start(next: Task) {
    setTask(next);
    setRecoveryCodes(null);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    router.refresh();
  }

  /** The change is made. New recovery codes stay open until they're saved. */
  function finished(result: Extract<TwoFactorResult, { success: string }>) {
    toast.success(result.success);
    if (result.recoveryCodes) setRecoveryCodes(result.recoveryCodes);
    else close();
  }

  return (
    <SectionCard
      id="two-factor"
      className="scroll-mt-20"
      icon={<ShieldCheck />}
      title="Two-factor authentication"
      description="Ask for a code as well as your password when you sign in, so a stolen password isn't enough."
      action={<Chip tone={status.enabled ? "success" : "neutral"}>{status.enabled ? "On" : "Off"}</Chip>}
    >
      {status.pendingResetAt && <PendingReset at={status.pendingResetAt} />}
      {status.required && (
        <InlineAlert tone="info" className="mb-4">
          Global moderators need an authenticator app to use the moderation tools. Email codes alone aren&apos;t enough.
        </InlineAlert>
      )}

      {!hasPassword ? (
        <p className="text-sm text-fg-muted">
          Set a password above first. If you sign in with a linked account, that account&apos;s own two-factor authentication
          protects you.
        </p>
      ) : !status.enabled ? (
        <div className="flex justify-end">
          <Button type="button" size="sm" onClick={() => start({ kind: "add", methods: missing })}>
            Turn on
          </Button>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {status.methods.map(({ method, addedAt }) => {
              const { label, icon: Icon } = METHOD[method];
              return (
                <Row key={method} icon={<Icon />} label={label} detail={<>Added <RelativeTime date={addedAt} suffix /></>}>
                  {status.methods.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => start({ kind: "remove", method })}
                      aria-label={`Remove ${label.toLowerCase()}`}
                    >
                      Remove
                    </Button>
                  )}
                </Row>
              );
            })}
            <Row
              icon={<KeyRound />}
              label="Recovery codes"
              detail={
                <span className={status.recoveryCodesLeft <= FEW_RECOVERY_CODES ? "text-warning" : undefined}>
                  {status.recoveryCodesLeft} left
                </span>
              }
            >
              <Button type="button" variant="ghost" size="sm" onClick={() => start({ kind: "codes" })}>
                Make new codes
              </Button>
            </Row>
          </ul>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {missing.map((method) => (
              <Button key={method} type="button" variant="outline" size="sm" onClick={() => start({ kind: "add", methods: [method] })}>
                {METHOD[method].add}
              </Button>
            ))}
            <Button type="button" variant="danger" size="sm" onClick={() => start({ kind: "off" })}>
              Turn off
            </Button>
          </div>
        </>
      )}

      <Sheet
        open={open}
        onOpenChange={(next) => {
          // The codes can't be shown again, so only "Done" closes them.
          if (!next && !recoveryCodes) close();
        }}
      >
        <SheetContent
          side={isDesktop ? "right" : "bottom"}
          showCloseButton={!recoveryCodes}
          className="max-h-[90dvh] md:max-h-none sm:max-w-md"
        >
          {recoveryCodes ? (
            <>
              <SheetHeader>
                <SheetTitle>Save your recovery codes</SheetTitle>
                <SheetDescription>Keep them somewhere safe, away from your phone.</SheetDescription>
              </SheetHeader>
              <SheetBody>
                <RecoveryCodes codes={recoveryCodes} onDone={close} />
              </SheetBody>
            </>
          ) : task?.kind === "add" ? (
            <AddMethod methods={task.methods} turningOn={!status.enabled} required={status.required} onDone={finished} />
          ) : task ? (
            <ConfirmChange task={task} methods={used} onDone={finished} />
          ) : null}
        </SheetContent>
      </Sheet>
    </SectionCard>
  );
}

/** A moderator's reset that is still waiting: whoever asked for it may not be the owner. */
function PendingReset({ at }: { at: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function cancel() {
    startTransition(async () => {
      const result = await cancelOwnTwoFactorResetAction();
      toast.fromResult(result);
      router.refresh();
    });
  }

  return (
    <div className="mb-4 space-y-2">
      <InlineAlert tone="danger">
        The AreSocial team was asked to turn this off for you. It happens on {istanbulTime(at)}. If you didn&apos;t ask, cancel it
        and change your password.
      </InlineAlert>
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={cancel} disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" />}
          Cancel the reset
        </Button>
      </div>
    </div>
  );
}

function Row({
  icon,
  label,
  detail,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  detail: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <IconBadge tone="neutral" size="sm" className="[&_svg]:size-4">
        {icon}
      </IconBadge>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-fg-muted">{detail}</p>
      </div>
      {children}
    </li>
  );
}

function SheetBody({ children }: { children: React.ReactNode }) {
  return (
    <div data-sheet-scroll className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
      {children}
    </div>
  );
}

type Done = (result: Extract<TwoFactorResult, { success: string }>) => void;

/** Adding a method: the password and which one, then its first code. */
function AddMethod({
  methods,
  turningOn,
  required,
  onDone,
}: {
  methods: TwoFactorMethodName[];
  turningOn: boolean;
  /** A global moderator without an authenticator app: only that one counts. */
  required: boolean;
  onDone: Done;
}) {
  const [isPending, startTransition] = useTransition();
  const [method, setMethod] = useState<TwoFactorMethodName>(methods[0]);
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<{ notice: string; totp?: { secret: string; uri: string; qr: string } } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function begin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await startTwoFactorMethodAction(method, password);
      if ("error" in result) return setError(result.error);
      setPassword("");
      setSetup({ notice: result.success, totp: result.totp });
    });
  }

  function confirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await confirmTwoFactorMethodAction(method, code);
      if ("error" in result) {
        setCode("");
        return setError(result.error);
      }
      onDone(result);
    });
  }

  function resend() {
    setError(null);
    startTransition(async () => {
      const result = await emailTwoFactorCodeAction();
      if ("error" in result) setError(result.error);
      else setSetup({ notice: result.success });
    });
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{turningOn ? "Turn on two-factor authentication" : METHOD[method].add}</SheetTitle>
        <SheetDescription>
          {setup
            ? "Enter the code to finish."
            : turningOn
              ? "Choose how you get your codes. Your other devices will be signed out."
              : "Enter your password to start."}
        </SheetDescription>
      </SheetHeader>
      <SheetBody>
        {!setup ? (
          <form onSubmit={begin} className="space-y-4">
            {error && <InlineAlert tone="danger">{error}</InlineAlert>}
            {methods.length > 1 && (
              <div className="space-y-2">
                <SegmentedControl
                  aria-label="How you get your codes"
                  tone="tint"
                  value={method}
                  onChange={setMethod}
                  options={methods.map((m) => ({ value: m, label: METHOD[m].label, icon: METHOD[m].icon }))}
                />
                <p className="text-sm text-fg-muted">
                  {method === "totp"
                    ? "An app such as Google Authenticator, Microsoft Authenticator or a password manager. The safer choice, and it works offline."
                    : "We email you a code each time. Anyone who can read your email can get it."}
                </p>
                {required && method === "email" && (
                  <InlineAlert tone="info">The moderation tools stay locked until you add an authenticator app.</InlineAlert>
                )}
              </div>
            )}
            <Field id="two-factor-password" label="Your password">
              <PasswordInput
                id="two-factor-password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isPending}
              />
            </Field>
            <Button type="submit" className="w-full" disabled={isPending || !password}>
              {isPending && <Loader2 className="animate-spin" />}
              Continue
            </Button>
          </form>
        ) : (
          <form onSubmit={confirm} className="space-y-4">
            {error && <InlineAlert tone="danger">{error}</InlineAlert>}
            <p className="text-sm text-fg-muted">{setup.notice}</p>
            {setup.totp && (
              <div className="space-y-3">
                {/* On white with its margin in both themes, or cameras can't read it. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={setup.totp.qr}
                  alt="QR code for your authenticator app"
                  className="mx-auto size-48 rounded-control border border-line bg-white"
                />
                <div className="rounded-control bg-surface-2 p-3 text-sm">
                  <p className="text-fg-muted">Can&apos;t scan it? Type this key into the app:</p>
                  <p data-testid="totp-secret" className="mt-1 select-all font-mono font-semibold">
                    {setup.totp.secret.match(/.{1,4}/g)?.join(" ")}
                  </p>
                  <a href={setup.totp.uri} className="mt-2 inline-block font-semibold text-tint-text hover:underline md:hidden">
                    Open in your authenticator app
                  </a>
                </div>
              </div>
            )}
            <Field id="two-factor-first-code" label="6-digit code">
              <CodeInput
                id="two-factor-first-code"
                source={method}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={isPending}
                autoFocus={method === "email"}
              />
            </Field>
            {method === "email" && (
              <Button type="button" variant="link" size="sm" className="px-0" onClick={resend} disabled={isPending}>
                Send a new code
              </Button>
            )}
            <Button type="submit" className="w-full" disabled={isPending || !code.trim()}>
              {isPending && <Loader2 className="animate-spin" />}
              {turningOn ? "Turn on" : "Add"}
            </Button>
          </form>
        )}
      </SheetBody>
    </>
  );
}

/** Removing a method, new recovery codes and turning 2FA off: the password and a code. */
function ConfirmChange({ task, methods, onDone }: { task: Exclude<Task, { kind: "add" }>; methods: TwoFactorMethodName[]; onDone: Done }) {
  const [isPending, startTransition] = useTransition();
  const [password, setPassword] = useState("");
  const [source, setSource] = useState<CodeSource>(defaultCodeSource(methods));
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const text = {
    remove: {
      title: task.kind === "remove" ? `Remove ${METHOD[task.method].label.toLowerCase()}` : "",
      description: "You won't be able to sign in with it any more.",
      button: "Remove",
    },
    codes: {
      title: "Make new recovery codes",
      description: "The old ones stop working at once.",
      button: "Make new codes",
    },
    off: {
      title: "Turn off two-factor authentication",
      description: "Your password alone will be enough to sign in. Your other devices will be signed out.",
      button: "Turn off",
    },
  }[task.kind];

  function run(proof: TwoFactorProof): Promise<TwoFactorResult> {
    if (task.kind === "remove") return removeTwoFactorMethodAction(task.method, proof);
    return task.kind === "codes" ? renewRecoveryCodesAction(proof) : disableTwoFactorAction(proof);
  }

  function changeSource(next: CodeSource) {
    setSource(next);
    setCode("");
    setError(null);
    setNotice(null);
  }

  function emailCode() {
    changeSource("email");
    startTransition(async () => {
      const result = await emailTwoFactorCodeAction();
      if ("error" in result) setError(result.error);
      else setNotice(result.success);
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await run({ password, code });
      if ("error" in result) setError(result.error);
      else onDone(result);
    });
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{text.title}</SheetTitle>
        <SheetDescription>{text.description}</SheetDescription>
      </SheetHeader>
      <SheetBody>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}
          {notice && <InlineAlert tone="info">{notice}</InlineAlert>}
          <Field id="two-factor-proof-password" label="Your password">
            <PasswordInput
              id="two-factor-proof-password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
            />
          </Field>
          <TwoFactorCodeField
            id="two-factor-proof-code"
            methods={methods}
            source={source}
            onSourceChange={changeSource}
            onEmailCode={emailCode}
            value={code}
            onValueChange={setCode}
            disabled={isPending}
          />
          <Button
            type="submit"
            variant={task.kind === "codes" ? "primary" : "danger"}
            className="w-full"
            disabled={isPending || !password || !code.trim()}
          >
            {isPending && <Loader2 className="animate-spin" />}
            {text.button}
          </Button>
        </form>
      </SheetBody>
    </>
  );
}

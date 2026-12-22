import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Stack, router, useLocalSearchParams, usePreventRemove } from "expo-router";
import { Copy, ExternalLink } from "lucide-react-native";
import type { TwoFactorStatus } from "@aresocial/shared/api";
import { defaultCodeSource, groupKey, type CodeSource } from "@aresocial/shared/two-factor";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { TWO_FACTOR_METHODS, type TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { PasswordInput } from "@/components/auth/password-input";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { CodeInput, TwoFactorCodeField } from "@/components/auth/two-factor-code-field";
import { RecoveryCodes } from "@/components/settings/recovery-codes";
import type { TwoFactorTask } from "@/components/settings/two-factor-card";
import { TWO_FACTOR_METHOD } from "@/components/settings/two-factor-methods";
import { Button, Field, InlineAlert, Screen, SegmentedControl, Skeleton, Text, useToast } from "@/components/ui";
import { useTwoFactorActions, useTwoFactorStatus, type MethodSetup } from "@/hooks/use-two-factor";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

const TASKS: readonly TwoFactorTask[] = ["add", "remove", "codes", "off"];

/** Where Settings shows the two-factor card. */
const leave = () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/settings", params: { section: "account" } }));

type Done = (result: { message: string; recoveryCodes?: string[] }) => void;

/**
 * One change to two-factor authentication (#350), opened from its Settings
 * card: add or remove a method, make new recovery codes, or turn it off. A
 * screen rather than a sheet, so the keyboard never covers the fields and
 * switching to an authenticator app and back keeps its place.
 */
export default function TwoFactorSettings() {
  const params = useLocalSearchParams<{ task?: string; method?: string }>();
  const task = TASKS.find((t) => t === params.task) ?? "add";
  const method = TWO_FACTOR_METHODS.find((m) => m === params.method);
  const session = useSession();
  const query = useTwoFactorStatus();
  const toast = useToast();
  // As it was when the screen opened: finishing refetches it, which must not swap the form for another.
  const [opened, setOpened] = useState<TwoFactorStatus | null>(null);
  if (!opened && query.data) setOpened(query.data);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);

  // The codes can't be shown again: only "Done" leaves them, not the back button or a swipe.
  usePreventRemove(codes !== null && !saved, () => toast("Save your recovery codes first, then tap Done.", "warning"));

  // Leaves once the guard above is off.
  useEffect(() => {
    if (saved) leave();
  }, [saved]);

  if (session.status !== "signed-in") return <SignInRequired title="Log in to see your settings" />;

  const done: Done = (result) => {
    toast(result.message, "success");
    if (result.recoveryCodes) setCodes(result.recoveryCodes);
    else leave();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: codes ? "Save your recovery codes" : "Two-factor authentication" }} />
      {codes ? (
        <RecoveryCodes
          codes={codes}
          onDone={() => setSaved(true)}
        />
      ) : !opened ? (
        query.isPending ? (
          <Skeleton className="h-40 w-full rounded-card" />
        ) : (
          <InlineAlert tone="danger">{errorMessage(query.error)}</InlineAlert>
        )
      ) : task === "add" ? (
        <AddMethod status={opened} only={method} onDone={done} />
      ) : (
        <ConfirmChange task={task} method={method} status={opened} onDone={done} />
      )}
    </Screen>
  );
}

function Heading({ title, description }: { title: string; description: string }) {
  return (
    <View className="gap-1">
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="muted">{description}</Text>
    </View>
  );
}

function PasswordField({ value, onChange, editable, onSubmit }: { value: string; onChange: (v: string) => void; editable: boolean; onSubmit?: () => void }) {
  return (
    <Field label="Your password" nativeID="two-factor-password-label">
      <PasswordInput
        accessibilityLabelledBy="two-factor-password-label"
        accessibilityLabel="Your password"
        value={value}
        onChangeText={onChange}
        autoComplete="current-password"
        textContentType="password"
        maxLength={AUTH_LIMITS.passwordMax}
        editable={editable}
        returnKeyType={onSubmit ? "go" : "next"}
        onSubmitEditing={onSubmit}
      />
    </Field>
  );
}

/** Adding a method: the password and which one, then its first code. */
function AddMethod({ status, only, onDone }: { status: TwoFactorStatus; only?: TwoFactorMethodName; onDone: Done }) {
  const { start, confirm, emailCode } = useTwoFactorActions();
  const toast = useToast();
  const used = status.methods.map((m) => m.method);
  const choices = TWO_FACTOR_METHODS.filter((m) => !used.includes(m) && (!only || m === only));
  const [method, setMethod] = useState<TwoFactorMethodName>(choices[0] ?? "totp");
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<MethodSetup | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const turningOn = !status.enabled;
  const pending = start.isPending || confirm.isPending || emailCode.isPending;
  const onError = (e: unknown) => setError(errorMessage(e));

  if (choices.length === 0) return <InlineAlert tone="success">This is already set up.</InlineAlert>;

  function begin() {
    if (!password || pending) return;
    setError(null);
    start.mutate(
      { method, password },
      {
        onSuccess: (result) => {
          setPassword("");
          setSetup(result);
        },
        onError,
      }
    );
  }

  function finish() {
    if (!code.trim() || pending) return;
    setError(null);
    confirm.mutate(
      { method, code },
      {
        onSuccess: onDone,
        onError: (e) => {
          setCode("");
          onError(e);
        },
      }
    );
  }

  function resend() {
    setError(null);
    emailCode.mutate(undefined, { onSuccess: (r) => setSetup({ notice: r.message }), onError });
  }

  const title = turningOn ? "Turn on two-factor authentication" : TWO_FACTOR_METHOD[method].add;
  if (!setup) {
    return (
      <>
        <Heading
          title={title}
          description={turningOn ? "Choose how you get your codes. Your other devices will be signed out." : "Enter your password to start."}
        />
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        {choices.length > 1 && (
          <View className="gap-2">
            <SegmentedControl
              label="How you get your codes"
              value={method}
              onChange={setMethod}
              options={choices.map((m) => ({ value: m, label: TWO_FACTOR_METHOD[m].label, icon: TWO_FACTOR_METHOD[m].icon }))}
            />
            <Text variant="small">
              {method === "totp"
                ? "An app such as Google Authenticator, Microsoft Authenticator or a password manager. The safer choice, and it works offline."
                : "We email you a code each time. Anyone who can read your email can get it."}
            </Text>
            {status.required && method === "email" && (
              <InlineAlert tone="tint">The moderation tools stay locked until you add an authenticator app.</InlineAlert>
            )}
          </View>
        )}
        <PasswordField value={password} onChange={setPassword} editable={!pending} onSubmit={begin} />
        <Button block loading={start.isPending} disabled={!password || pending} onPress={begin}>
          Continue
        </Button>
      </>
    );
  }

  const totp = setup.totp;
  return (
    <>
      <Heading title={title} description={setup.notice} />
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      {totp && (
        <View className="gap-3 rounded-card bg-surface-2 p-4">
          <Button
            icon={ExternalLink}
            onPress={() =>
              void Linking.openURL(totp.uri).catch(() => toast("No authenticator app opened. Copy the key into yours instead.", "danger"))
            }
          >
            Open in authenticator app
          </Button>
          <Text variant="small">Or type this key into the app yourself:</Text>
          <Text selectable accessibilityLabel="Authenticator key" className="font-mono text-sm">
            {groupKey(totp.secret)}
          </Text>
          <Button
            size="sm"
            variant="outline"
            icon={Copy}
            className="self-start"
            onPress={() => void Clipboard.setStringAsync(totp.secret).then(() => toast("Key copied", "success"))}
          >
            Copy key
          </Button>
        </View>
      )}
      <Field label="6-digit code" nativeID="two-factor-first-code-label">
        <CodeInput
          source={method}
          accessibilityLabelledBy="two-factor-first-code-label"
          accessibilityLabel="6-digit code"
          value={code}
          onChangeText={setCode}
          editable={!pending}
          returnKeyType="go"
          onSubmitEditing={finish}
          autoFocus={method === "email"}
        />
      </Field>
      {method === "email" && (
        <Button variant="link" size="sm" className="self-start px-0" disabled={pending} onPress={resend}>
          Send a new code
        </Button>
      )}
      <Button block loading={confirm.isPending} disabled={!code.trim() || pending} onPress={finish}>
        {turningOn ? "Turn on" : "Add"}
      </Button>
    </>
  );
}

/** Removing a method, new recovery codes and turning 2FA off: the password and a code. */
function ConfirmChange({
  task,
  method,
  status,
  onDone,
}: {
  task: Exclude<TwoFactorTask, "add">;
  method?: TwoFactorMethodName;
  status: TwoFactorStatus;
  onDone: Done;
}) {
  const { remove, renewCodes, turnOff, emailCode } = useTwoFactorActions();
  const methods = status.methods.map((m) => m.method);
  const [password, setPassword] = useState("");
  const [source, setSource] = useState<CodeSource>(defaultCodeSource(methods));
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const saving = remove.isPending || renewCodes.isPending || turnOff.isPending;
  const pending = saving || emailCode.isPending;
  const onError = (e: unknown) => setError(errorMessage(e));

  if (!status.enabled || (task === "remove" && !method)) {
    return <InlineAlert tone="tint">There is nothing to change here any more.</InlineAlert>;
  }

  const text = {
    remove: {
      title: method ? `Remove ${TWO_FACTOR_METHOD[method].label.toLowerCase()}` : "",
      description: "You won't be able to sign in with it any more.",
      button: "Remove",
    },
    codes: { title: "Make new recovery codes", description: "The old ones stop working at once.", button: "Make new codes" },
    off: {
      title: "Turn off two-factor authentication",
      description: "Your password alone will be enough to sign in. Your other devices will be signed out.",
      button: "Turn off",
    },
  }[task];

  function changeSource(next: CodeSource) {
    setSource(next);
    setCode("");
    setError(null);
    setNotice(null);
  }

  function submit() {
    if (!password || !code.trim() || pending) return;
    setError(null);
    setNotice(null);
    const proof = { password, code };
    const callbacks = { onSuccess: onDone, onError };
    if (task === "remove") remove.mutate({ method: method!, proof }, callbacks);
    else if (task === "codes") renewCodes.mutate(proof, callbacks);
    else turnOff.mutate(proof, callbacks);
  }

  return (
    <>
      <Heading title={text.title} description={text.description} />
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      {notice && <InlineAlert tone="tint">{notice}</InlineAlert>}
      <PasswordField value={password} onChange={setPassword} editable={!pending} />
      <TwoFactorCodeField
        methods={methods}
        source={source}
        onSourceChange={changeSource}
        onEmailCode={() => {
          changeSource("email");
          emailCode.mutate(undefined, { onSuccess: (r) => setNotice(r.message), onError });
        }}
        value={code}
        onValueChange={setCode}
        onSubmit={submit}
        disabled={pending}
      />
      <Button block variant={task === "codes" ? "primary" : "danger"} loading={saving} disabled={!password || !code.trim() || pending} onPress={submit}>
        {text.button}
      </Button>
    </>
  );
}

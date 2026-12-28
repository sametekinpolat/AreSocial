import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { defaultCodeSource, type CodeSource } from "@aresocial/shared/two-factor";
import { TWO_FACTOR_LIMITS } from "@aresocial/shared/validations/two-factor";
import { TwoFactorCodeField } from "@/components/auth/two-factor-code-field";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, Checkbox, InlineAlert, Screen, Text } from "@/components/ui";
import { useAppConfig } from "@/hooks/use-app-config";
import { errorMessage } from "@/lib/errors";
import { useSession, type SecondStep } from "@/providers/session";

/**
 * The code step of a sign-in (#350), after a correct password, like the
 * web's. Going back returns to the password. When the challenge is over (10
 * minutes, 5 wrong codes, a password change) the session drops it, and this
 * goes back to the password too, which says why.
 */
export default function TwoFactor() {
  const { secondStep, status } = useSession();
  // Over without signing in: back to the password screen that is already open, with its username.
  const ended = !secondStep && status === "signed-out";
  useEffect(() => {
    if (ended) router.dismissTo("/login");
  }, [ended]);
  if (!secondStep) return null;
  return <CodeStep key={secondStep.challenge} step={secondStep} />;
}

function CodeStep({ step }: { step: SecondStep }) {
  const { finishSecondStep, emailSignInCode } = useSession();
  const { supportEmail } = useAppConfig();
  const [source, setSource] = useState<CodeSource>(defaultCodeSource(step.methods));
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(step.error);
  const [notice, setNotice] = useState<string | null>(step.notice);
  const [pending, setPending] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  function changeSource(next: CodeSource) {
    setSource(next);
    setCode("");
    setError(null);
    setNotice(null);
  }

  async function run(action: () => Promise<void>) {
    if (pending) return;
    setError(null);
    setNotice(null);
    setPending(true);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      setCode("");
    } finally {
      setPending(false);
    }
  }

  const emailCode = () => {
    changeSource("email");
    void run(async () => setNotice(await emailSignInCode()));
  };
  const submit = () => {
    if (code.trim()) void run(() => finishSecondStep(code, remember));
  };

  return (
    <Screen>
      <AuthHeader title="Two-factor authentication" description="Your password is right. Enter a code to finish signing in." />
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      {notice && <InlineAlert tone="tint" announce>{notice}</InlineAlert>}

      <View className="gap-4">
        <TwoFactorCodeField
          methods={step.methods}
          source={source}
          onSourceChange={changeSource}
          onEmailCode={emailCode}
          value={code}
          onValueChange={setCode}
          onSubmit={submit}
          disabled={pending}
          autoFocus
        />
        <Checkbox
          checked={remember}
          onChange={setRemember}
          disabled={pending}
          label={`Remember this device for ${TWO_FACTOR_LIMITS.trustedDeviceDays} days`}
          hint="You'll only need your password here. Don't tick this on a shared phone."
        />
        <Button block size="lg" icon={ArrowRight} loading={pending} disabled={!code.trim()} onPress={submit}>
          Continue
        </Button>
        <View className="flex-row justify-between">
          <Button variant="link" size="sm" className="px-0" disabled={pending} onPress={() => router.back()}>
            Back to password
          </Button>
          <Button
            variant="link"
            size="sm"
            className="px-0"
            accessibilityState={{ expanded: helpOpen }}
            onPress={() => setHelpOpen((open) => !open)}
          >
            Lost access?
          </Button>
        </View>
        {helpOpen && (
          <View className="gap-2 rounded-control bg-surface-2 p-3">
            <Text variant="small">
              {`When you turned on two-factor authentication you got ${TWO_FACTOR_LIMITS.recoveryCodeCount} recovery codes. Any unused one works here instead of a code: choose "Use a recovery code".`}
            </Text>
            {supportEmail && (
              <>
                <Text variant="small">{"No recovery codes left? Write to us. We'll check who you are before we change anything."}</Text>
                <Button
                  variant="link"
                  size="sm"
                  className="self-start px-0"
                  // No mail app: the address is on the button to copy down.
                  onPress={() => void Linking.openURL(`mailto:${supportEmail}`).catch(() => {})}
                >
                  {supportEmail}
                </Button>
              </>
            )}
          </View>
        )}
      </View>
    </Screen>
  );
}

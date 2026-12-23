import { useState } from "react";
import { View } from "react-native";
import { Stack, router } from "expo-router";
import { CircleAlert, CircleCheck, type LucideIcon } from "lucide-react-native";
import { Button, EmptyState, Screen } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

type Outcome = { ok: true; message: string } | { ok: false; message: string };

/**
 * A sign-up link opened in the app (#272); links that change an existing
 * account use <EmailLinkConfirmScreen> (#393). Nothing happens until the button is pressed, so
 * a mail scanner that opens the link can't use it up. The token is sent once
 * and kept only in this screen.
 */
export function EmailLinkScreen({
  token,
  title,
  icon,
  description,
  action,
  run,
  loginParams,
}: {
  token: string | undefined;
  title: string;
  icon: LucideIcon;
  description: string;
  /** The button, e.g. "Verify my email". */
  action: string;
  /** Uses the link; resolves to the success message. */
  run: (token: string) => Promise<string>;
  /** Passed to the login screen by "Log in", e.g. the email to prefill (#306). */
  loginParams?: Record<string, string>;
}) {
  const { status, reload } = useSession();
  const signedIn = status === "signed-in";
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(token ? null : { ok: false, message: "This link is missing its token." });

  async function confirm() {
    if (!token || pending) return;
    setPending(true);
    try {
      const message = await run(token);
      setOutcome({ ok: true, message });
      // The account may show the change (email, title): refresh it.
      if (signedIn) await reload();
    } catch (e) {
      setOutcome({ ok: false, message: errorMessage(e) });
    } finally {
      setPending(false);
    }
  }

  const next = signedIn ? (
    <Button onPress={() => router.replace("/settings")}>Go to settings</Button>
  ) : (
    <Button onPress={() => router.replace(loginParams ? { pathname: "/login", params: loginParams } : "/login")}>Log in</Button>
  );

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <View className="flex-1 justify-center">
        {outcome?.ok ? (
          <EmptyState icon={CircleCheck} tone="success" title="Done" description={outcome.message} action={next} />
        ) : outcome ? (
          <EmptyState icon={CircleAlert} tone="danger" title="That link didn't work" description={outcome.message} action={next} />
        ) : (
          <EmptyState
            icon={icon}
            title={title}
            description={description}
            action={
              <Button size="lg" loading={pending} disabled={pending} onPress={() => void confirm()}>
                {action}
              </Button>
            }
          />
        )}
      </View>
    </Screen>
  );
}

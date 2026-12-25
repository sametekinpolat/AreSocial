import { useState } from "react";
import { View } from "react-native";
import { Stack, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ban, CircleAlert, CircleCheck } from "lucide-react-native";
import type { EmailLinkResponse } from "@aresocial/shared/api";
import { EMAIL_LINK_TEXT, emailLinkText } from "@aresocial/shared/email-links";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, Card, EmptyState, InlineAlert, Screen, Skeleton, Text } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/**
 * The confirm step of a link that changes an account (#393): a new email
 * address or a staff title. The same states and wording as the web's
 * <EmailLinkConfirm>: it shows what the link is for, the account that asked
 * confirms, and anyone holding the link can refuse it.
 */
export function EmailLinkConfirmScreen({
  token,
  title,
  check,
  confirm,
  refuse,
}: {
  token: string | undefined;
  /** The screen's header. */
  title: string;
  check: (token: string) => Promise<EmailLinkResponse>;
  confirm: (token: string) => Promise<unknown>;
  refuse: (token: string) => Promise<unknown>;
}) {
  const { status, user, reload } = useSession();
  const signedIn = status === "signed-in";
  const link = useQuery({
    // Asked again after signing in: `yours` depends on the account.
    queryKey: ["email-link", title, token, user?.id ?? null],
    queryFn: () => check(token!),
    enabled: !!token,
    retry: false,
    gcTime: 0,
    // Checked once: a failed check on return to the app would replace the form (#376).
    refetchOnWindowFocus: false,
  });
  const [pending, setPending] = useState<"confirm" | "refuse" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ confirmed: boolean; heading: string; text: string } | null>(null);

  const next = signedIn ? (
    <Button onPress={() => router.replace("/settings")}>Back to settings</Button>
  ) : (
    <Button onPress={() => router.replace("/login")}>Log in</Button>
  );
  const header = <Stack.Screen options={{ title }} />;

  if (outcome) {
    return (
      <Screen>
        {header}
        <View className="flex-1 justify-center">
          <EmptyState
            icon={outcome.confirmed ? CircleCheck : Ban}
            tone={outcome.confirmed ? "success" : "tint"}
            title={outcome.heading}
            description={outcome.text}
            action={outcome.confirmed || signedIn ? next : undefined}
          />
        </View>
      </Screen>
    );
  }

  if (!token || link.isError) {
    return (
      <Screen>
        {header}
        <View className="flex-1 justify-center">
          <EmptyState
            icon={CircleAlert}
            tone="danger"
            title={EMAIL_LINK_TEXT.badHeading}
            description={token ? errorMessage(link.error) : EMAIL_LINK_TEXT.missingToken}
            action={next}
          />
        </View>
      </Screen>
    );
  }

  if (link.isPending) {
    return (
      <Screen>
        {header}
        <Skeleton className="h-48 w-full rounded-card" />
      </Screen>
    );
  }

  const { username, yours } = link.data;
  const text = emailLinkText(link.data);

  async function run(which: "confirm" | "refuse") {
    if (!token || pending) return;
    setError(null);
    setPending(which);
    try {
      if (which === "confirm") {
        await confirm(token);
        setOutcome({ confirmed: true, heading: text.doneHeading, text: text.done });
        // The account shows the change (email, title): refresh it.
        void reload();
      } else {
        await refuse(token);
        setOutcome({ confirmed: false, heading: EMAIL_LINK_TEXT.refusedHeading, text: EMAIL_LINK_TEXT.refused });
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(null);
    }
  }

  return (
    <Screen>
      {header}
      <AuthHeader title={text.heading} description={text.description} />
      <View className="gap-4">
        <Card className="gap-3">
          {text.rows.map((row) => (
            <View key={row.label} accessible>
              <Text variant="small">{row.label}</Text>
              <Text className="font-body-semibold">{row.value}</Text>
            </View>
          ))}
        </Card>
        {signedIn && !yours && <InlineAlert tone="tint">{EMAIL_LINK_TEXT.otherAccount(username)}</InlineAlert>}
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <View className="gap-2">
          {yours && (
            <Button block loading={pending === "confirm"} disabled={!!pending} onPress={() => void run("confirm")}>
              {text.action}
            </Button>
          )}
          {!signedIn && (
            <Button block disabled={!!pending} onPress={() => router.push("/login")}>
              {EMAIL_LINK_TEXT.logIn(username)}
            </Button>
          )}
          <Button block variant="ghost" loading={pending === "refuse"} disabled={!!pending} onPress={() => void run("refuse")}>
            {EMAIL_LINK_TEXT.refuse}
          </Button>
        </View>
      </View>
    </Screen>
  );
}

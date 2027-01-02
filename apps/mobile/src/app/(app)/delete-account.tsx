import { useState } from "react";
import { Switch, View } from "react-native";
import { Stack, router } from "expo-router";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { useQuery } from "@tanstack/react-query";
import { CloudOff, Crown, KeyRound, Trash2, UserX } from "lucide-react-native";
import type { DeletionPlanResponse } from "@aresocial/shared/api";
import { ACCOUNT_DELETION } from "@aresocial/shared/validations/account-deletion";
import { PasswordInput } from "@/components/auth/password-input";
import { FormScreen } from "@/components/layout/form-screen";
import { Button, EmptyState, Field, InlineAlert, Input, SectionCard, Skeleton, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/** Deleting your account (#144), like the web's Settings → Account → Delete account. */
export default function DeleteAccountScreen() {
  const { status } = useSession();
  const plan = useQuery({ queryKey: ["me", "deletion-plan"], queryFn: () => api.me.deletion.plan(), enabled: status === "signed-in" });
  if (status !== "signed-in") return <SignInRequired />;

  return (
    <FormScreen>
      <Stack.Screen options={{ title: "Delete account" }} />
      {plan.data ? (
        <DeleteForm plan={plan.data} />
      ) : plan.isPending ? (
        <View accessibilityLabel="Loading" className="gap-3">
          <Skeleton className="h-40 w-full rounded-card" />
          <Skeleton className="h-24 w-full rounded-card" />
        </View>
      ) : (
        <EmptyState
          icon={CloudOff}
          tone="danger"
          title="Couldn't load this"
          description={errorMessage(plan.error)}
          action={<Button onPress={() => void plan.refetch()}>Try again</Button>}
        />
      )}
    </FormScreen>
  );
}

/** Pushed over this screen, so Back returns to the form. */
const openSettings = (section: "privacy" | "account") => router.push({ pathname: "/settings", params: { section } });

function handOver(c: DeletionPlanResponse["communities"][number]) {
  if (!c.newOwner) return "You're its only member, so it will be closed.";
  const who = c.newOwner.username ? `u/${c.newOwner.username}` : "another member";
  return c.via === "moderator" ? `Goes to ${who}, its longest-serving moderator.` : `Goes to ${who}, its longest-standing member.`;
}

function DeleteForm({ plan }: { plan: DeletionPlanResponse }) {
  const { forget } = useSession();
  const { colors } = useTheme();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [removeContent, setRemoveContent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const blocked = plan.isLastGlobalModerator || !plan.hasPassword;
  const canSubmit = !sending && !blocked && username.trim().length > 0 && password.length > 0;

  async function submit() {
    if (!canSubmit) return;
    setSending(true);
    setError(null);
    try {
      await api.me.deletion.request({ confirmUsername: username, password, removeContent });
      // Every session ended on the server; signing in again offers to cancel.
      await forget("Your account is scheduled for deletion and you've been signed out everywhere. Sign in to cancel.");
      router.replace("/");
    } catch (e) {
      setError(errorMessage(e));
      setSending(false);
    }
  }

  return (
    <View className="gap-4">
      <SectionCard icon={UserX} title="What happens">
        <View className="gap-2">
          <Text variant="muted">
            {`You're signed out everywhere. Your account is deleted for good after ${ACCOUNT_DELETION.graceDays} days. Until then, sign in and choose Cancel deletion to get everything back as it was.`}
          </Text>
          <Text variant="muted">
            Your posts and comments stay, shown with the author as [deleted], unless you remove them below. Replies from
            other people stay either way.
          </Text>
          <Text variant="muted">
            Removed posts, comments and photos are kept privately for investigations until the evidence retention period
            ends, like any deleted post. Your username can&apos;t be taken by anyone else afterwards.
          </Text>
          <Text variant="muted">
            If you have a university address, it can&apos;t be used to open a new account while we keep a record of the
            deleted one. This can take years.
          </Text>
          <Text variant="muted">Want a copy first? Wait for your copy before you delete your account.</Text>
          <Text variant="link" accessibilityRole="link" onPress={() => openSettings("privacy")}>
            Download your data
          </Text>
        </View>
      </SectionCard>

      {plan.communities.length > 0 && (
        <SectionCard icon={Crown} title="Communities you own" description="They pass to someone else as soon as you confirm, even if you cancel later.">
          <View className="gap-3">
            {plan.communities.map((c) => (
              <View key={c.id}>
                <Text variant="label">c/{c.name}</Text>
                <Text variant="small">{handOver(c)}</Text>
              </View>
            ))}
          </View>
        </SectionCard>
      )}

      {plan.isGlobalModerator && (
        <InlineAlert tone={plan.isLastGlobalModerator ? "danger" : "warning"} announce={false}>
          {plan.isLastGlobalModerator
            ? "You're the last global moderator. Make someone else a global moderator before deleting your account."
            : "You'll step down as a global moderator as soon as you confirm, even if you cancel later."}
        </InlineAlert>
      )}

      {!plan.hasPassword ? (
        <View className="gap-3">
          <InlineAlert tone="warning">
            Your account has no password. Set one in Settings → Account, then come back to delete it.
          </InlineAlert>
          <Button block variant="outline" icon={KeyRound} onPress={() => openSettings("account")}>
            Set a password
          </Button>
        </View>
      ) : (
        <View className="gap-4">
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}
          <View className="flex-row items-center gap-3">
            <View className="flex-1">
              <Text variant="label">Also remove my posts and comments</Text>
              <Text variant="small">Your posts disappear for everyone; your comments show as [removed].</Text>
            </View>
            <Switch
              accessibilityLabel="Also remove my posts and comments"
              value={removeContent}
              onValueChange={setRemoveContent}
              disabled={sending}
              trackColor={{ true: colors.danger, false: colors["line-strong"] }}
            />
          </View>
          <Field label={`Type your username${plan.username ? ` (${plan.username})` : ""} to confirm`}>
            <Input
              accessibilityLabel="Your username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!sending && !blocked}
            />
          </Field>
          <Field label="Your password">
            <PasswordInput
              accessibilityLabel="Your password"
              value={password}
              onChangeText={setPassword}
              autoComplete="current-password"
              editable={!sending && !blocked}
            />
          </Field>
          <Button block size="lg" variant="danger" icon={Trash2} loading={sending} disabled={!canSubmit} onPress={submit}>
            Delete my account
          </Button>
        </View>
      )}
    </View>
  );
}

import { useState } from "react";
import { View } from "react-native";
import { Redirect, Stack, router } from "expo-router";
import { Check } from "lucide-react-native";
import { ProfileSettingsSchema, SETTINGS_LIMITS } from "@aresocial/shared/validations/settings";
import { Avatar, Button, Card, Field, InlineAlert, Input, Screen, Text, useToast } from "@/components/ui";
import { useUpdateProfile } from "@/hooks/use-profile";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/**
 * Edit your profile (#163), like the web's Settings → Profile: the display
 * name for now. Avatar and banner need photo uploads in the app (#180).
 */
export default function EditProfileScreen() {
  const { status, user } = useSession();
  const [name, setName] = useState(user?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateProfile();
  const toast = useToast();

  if (status !== "signed-in" || !user) return <Redirect href="/login" />;

  const unchanged = name.trim() === (user.name ?? "");
  const nearLimit = name.length > SETTINGS_LIMITS.nameMax - 10;

  function save() {
    const parsed = ProfileSettingsSchema.safeParse({ name });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your display name.");
      return;
    }
    setError(null);
    update.mutate(parsed.data.name ?? "", {
      onSuccess: () => {
        toast("Profile saved", "success");
        if (router.canGoBack()) router.back();
      },
      onError: (e) => setError(errorMessage(e)),
    });
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: "Edit profile" }} />
      <View className="gap-5">
        <Card className="flex-row items-center gap-3 p-4">
          <Avatar name={user.username ?? "?"} uri={user.image} size="lg" />
          <View className="flex-1 gap-0.5">
            <Text variant="strong">{user.username ? `u/${user.username}` : "Your account"}</Text>
            <Text variant="small">Change your avatar and banner on the web for now. Photo uploads are coming to the app.</Text>
          </View>
        </Card>

        {error && <InlineAlert tone="danger">{error}</InlineAlert>}

        <Field
          label="Display name"
          nativeID="display-name-label"
          hint={
            nearLimit
              ? `${name.length} / ${SETTINGS_LIMITS.nameMax}`
              : "Shown on your profile above your username. Leave it empty to show just your username."
          }
        >
          <Input
            accessibilityLabelledBy="display-name-label"
            accessibilityLabel="Display name"
            value={name}
            onChangeText={(text) => {
              setName(text);
              setError(null);
            }}
            placeholder={user.username ?? "Your name"}
            maxLength={SETTINGS_LIMITS.nameMax}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={save}
            editable={!update.isPending}
          />
        </Field>

        <Button block size="lg" icon={Check} loading={update.isPending} disabled={unchanged || update.isPending} onPress={save}>
          Save
        </Button>
      </View>
    </Screen>
  );
}

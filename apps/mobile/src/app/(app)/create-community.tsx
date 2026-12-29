import { useState } from "react";
import { View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { COMMUNITY_LIMITS, nameProblem, toCommunityName } from "@aresocial/shared/validations/community";
import { FormScreen } from "@/components/layout/form-screen";
import { Button, Field, InlineAlert, Input, Text } from "@/components/ui";
import { useCreateCommunity, useNameHolder } from "@/hooks/use-communities";
import { errorMessage } from "@/lib/errors";

const { nameMin, nameMax, descriptionMax } = COMMUNITY_LIMITS;

/** Start a community (#163), like the web's form: name and an optional description. */
export default function CreateCommunityScreen() {
  const params = useLocalSearchParams<{ name?: string }>();
  const [name, setName] = useState(() => toCommunityName(params.name ?? ""));
  const [description, setDescription] = useState("");
  const create = useCreateCommunity();
  const holder = useNameHolder(create);

  const problem = nameProblem(name);
  const canSubmit = !create.isPending && name.length >= nameMin && !problem;

  function submit() {
    if (!canSubmit) return;
    create.mutate(
      { name, description: description.trim() || undefined },
      { onSuccess: (created) => router.replace({ pathname: "/communities/[name]", params: { name: created.name } }) }
    );
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: "New community" }} />
      <Text variant="muted">Find your people, or start a place for them.</Text>
      <Field label="Name" nativeID="community-name" error={problem} hint={`${name.length}/${nameMax}. Letters, numbers and underscores.`}>
        <View className="justify-center">
          <Text className="absolute left-4 z-10 font-body-semibold text-[15px] text-fg-muted">c/</Text>
          <Input
            value={name}
            onChangeText={(text) => setName(text.replace(/\s+/g, "_").slice(0, nameMax))}
            accessibilityLabelledBy="community-name"
            accessibilityLabel="Name"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            maxLength={nameMax}
            invalid={!!problem}
            placeholder="your_community"
            className="pl-9"
            editable={!create.isPending}
          />
        </View>
      </Field>
      <Field label="Description (optional)" nativeID="community-description" hint={`${description.length}/${descriptionMax}`}>
        <Input
          value={description}
          onChangeText={setDescription}
          accessibilityLabelledBy="community-description"
          accessibilityLabel="Description"
          multiline
          maxLength={descriptionMax}
          placeholder="What is it about?"
          className="h-28 py-3"
          textAlignVertical="top"
          editable={!create.isPending}
        />
      </Field>
      {create.isError && <InlineAlert tone="danger">{errorMessage(create.error)}</InlineAlert>}
      {create.isError && holder && (
        <Button block variant="soft" onPress={() => router.replace({ pathname: "/communities/[name]", params: { name: holder } })}>
          {`Open c/${holder}`}
        </Button>
      )}
      <Button block size="lg" icon={Sparkles} loading={create.isPending} disabled={!canSubmit} onPress={submit}>
        Create community
      </Button>
    </FormScreen>
  );
}

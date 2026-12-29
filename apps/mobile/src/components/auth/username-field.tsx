import { ActivityIndicator, View } from "react-native";
import { AtSign, Check, X } from "lucide-react-native";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { Field, Input, Text } from "@/components/ui";
import { usernameBlocked, type UsernameAvailability } from "@/hooks/use-username-availability";
import { useAnnounceOnIOS } from "@/lib/announce";
import { useTheme } from "@/theme/theme-provider";

/** Username input with live availability feedback, like the web's. */
export function UsernameField({
  value,
  onChange,
  status: availability,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  status: UsernameAvailability;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const available = availability.status === "available" ? `u/${value.trim()} is yours if you want it.` : null;
  useAnnounceOnIOS(available);
  return (
    <Field
      label="Username"
      nativeID="username-label"
      error={
        availability.status === "taken"
          ? "That username is taken."
          : availability.status === "invalid"
            ? `${availability.message}.`
            : undefined
      }
      hint={
        available ? (
          <Text variant="small" className="font-body-medium text-success">
            {available}
          </Text>
        ) : (
          "Lowercase letters, numbers and underscores. This is how people will see you around AreSocial."
        )
      }
    >
      <View className="justify-center">
        <View className="absolute left-4 z-10" pointerEvents="none">
          <AtSign size={18} color={colors["fg-subtle"]} />
        </View>
        <Input
          accessibilityLabelledBy="username-label"
          accessibilityLabel="Username"
          autoComplete="username-new"
          textContentType="username"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={AUTH_LIMITS.usernameMax}
          placeholder="your_name"
          value={value}
          // Usernames are lowercase: show what will be saved while typing.
          onChangeText={(text) => onChange(text.toLowerCase())}
          editable={!disabled}
          invalid={usernameBlocked(availability)}
          className="pl-11 pr-11"
        />
        <View className="absolute right-4" accessibilityLiveRegion="polite">
          {availability.status === "checking" && <ActivityIndicator size="small" color={colors["fg-subtle"]} accessibilityLabel="Checking" />}
          {availability.status === "available" && <Check size={18} color={colors.success} accessibilityLabel="Available" />}
          {usernameBlocked(availability) && (
            <X size={18} color={colors.danger} accessibilityLabel={availability.status === "taken" ? "Taken" : "Not allowed"} />
          )}
        </View>
      </View>
    </Field>
  );
}

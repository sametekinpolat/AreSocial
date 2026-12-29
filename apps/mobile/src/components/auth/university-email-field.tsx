import { Pressable, View } from "react-native";
import { Check, TriangleAlert } from "lucide-react-native";
import { z } from "zod";
import {
  NOT_UNIVERSITY_WARNING,
  STAFF_ADDRESS_NOTE,
  checkUniversityEmail,
  universityEmailMessage,
  type UniversityConfig,
  type UniversityEmailCheck,
} from "@aresocial/shared/university";
import { Field, Input, Text } from "@/components/ui";
import { useAnnounceOnIOS } from "@/lib/announce";
import { useTheme } from "@/theme/theme-provider";

const wellFormed = z.email();

/** What the sign-up form shows for the address typed so far (#274), the same as the web's. */
export type EmailFieldState =
  | { status: "empty" }
  /** Not an address yet: the button stays off, without nagging mid-word. */
  | { status: "malformed"; suggestion: string | null }
  | ({ status: "checked" } & UniversityEmailCheck);

/**
 * Checked on the phone, instantly. Only the shape blocks submitting: any
 * well-formed address may be invited, which only the server checks, on
 * submit. Nothing here says whether an address is registered.
 */
export function emailFieldState(email: string, config: UniversityConfig): EmailFieldState {
  const address = email.trim().toLowerCase();
  if (!address) return { status: "empty" };
  const check = checkUniversityEmail(address, config);
  if (!wellFormed.safeParse(address).success) {
    return { status: "malformed", suggestion: check.kind === "other" ? check.suggestion : null };
  }
  return { status: "checked", ...check };
}

export const emailBlocked = (state: EmailFieldState) => state.status !== "checked";

const UNIVERSITY_EMAIL = "University email";

/** What a screen reader reads once the address is complete, the same as the hint shows. */
function spokenHint(state: EmailFieldState) {
  if (state.status !== "checked") return null;
  if (state.kind !== "university") return NOT_UNIVERSITY_WARNING;
  return state.staff ? `${UNIVERSITY_EMAIL}. ${STAFF_ADDRESS_NOTE}` : UNIVERSITY_EMAIL;
}

export function UniversityEmailField({
  value,
  onChange,
  state,
  config,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  state: EmailFieldState;
  config: UniversityConfig;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  useAnnounceOnIOS(spokenHint(state));
  const suggestion = state.status === "malformed" || (state.status === "checked" && state.kind === "other") ? state.suggestion : null;
  let hint: React.ReactNode = universityEmailMessage(config.universityEmailDomains);
  if (state.status === "checked" && state.kind === "university") {
    hint = (
      <View className="gap-0.5" accessibilityLiveRegion="polite">
        <View className="flex-row items-center gap-1">
          <Check size={14} color={colors.success} />
          <Text variant="small" className="font-body-medium text-success">
            {UNIVERSITY_EMAIL}
          </Text>
        </View>
        {state.staff && <Text variant="small">{STAFF_ADDRESS_NOTE}</Text>}
      </View>
    );
  } else if (state.status === "checked") {
    hint = (
      <View className="flex-row items-start gap-1" accessibilityLiveRegion="polite">
        <TriangleAlert size={14} color={colors.warning} style={{ marginTop: 2 }} />
        <Text variant="small" className="flex-1 font-body-medium text-warning">
          {NOT_UNIVERSITY_WARNING}
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-1.5">
      <Field label="Email" nativeID="email-label" hint={hint}>
        <Input
          accessibilityLabelledBy="email-label"
          accessibilityLabel="Email"
          value={value}
          onChangeText={onChange}
          placeholder={`you@${config.universityEmailDomains[0] ?? "university.edu"}`}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          editable={!disabled}
        />
      </Field>
      {suggestion && (
        <Pressable accessibilityRole="button" onPress={() => onChange(suggestion)} disabled={disabled} hitSlop={12}>
          <Text variant="small" className="font-body-medium text-tint-text">
            Did you mean {suggestion}?
          </Text>
        </Pressable>
      )}
    </View>
  );
}

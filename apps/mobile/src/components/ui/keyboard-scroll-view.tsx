import type { ComponentProps } from "react";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Room between the field being typed in and the keyboard. */
const FIELD_GAP = 20;

/**
 * The scroll view under every form (#365): it makes room for the keyboard at
 * the end of its content, scrolls the focused field into view, and lets
 * buttons work on the first tap. Use it through `Screen`, `FormScreen` or `Sheet`.
 *
 * It expects the bottom safe area to be left free already, which the keyboard
 * covers too. If it isn't, pass `extraKeyboardSpace={0}`.
 */
export function KeyboardScrollView(props: ComponentProps<typeof KeyboardAwareScrollView>) {
  const insets = useSafeAreaInsets();
  return <KeyboardAwareScrollView bottomOffset={FIELD_GAP} extraKeyboardSpace={-insets.bottom} keyboardShouldPersistTaps="handled" {...props} />;
}

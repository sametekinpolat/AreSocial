import type { screen } from "@testing-library/react-native";

type Element = ReturnType<typeof screen.getByRole>;

/**
 * The accessible element around a control, or null (#429). VoiceOver treats
 * such a parent as one item and skips what is inside it. A link that is text
 * in a longer text is fine: React Native lists those on their own.
 */
export function accessibleParent(control: Element): Element | null {
  for (let parent = control.parent; parent; parent = parent.parent) {
    if (parent.props.accessible === true && !(parent.type === "Text" && control.type === "Text")) return parent;
  }
  return null;
}

/** Fails when a screen reader can't reach the control. */
export function expectReachable(control: Element) {
  const parent = accessibleParent(control);
  if (parent) {
    const name = (e: Element) => e.props.accessibilityLabel ?? e.type;
    throw new Error(`"${name(control)}" is inside an accessible element ("${name(parent)}"), so VoiceOver skips it.`);
  }
}

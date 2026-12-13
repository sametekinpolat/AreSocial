import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

/**
 * The keyboard's height while it's open, 0 otherwise. Plain React Native
 * events, so it works in Expo Go on both platforms (Android draws edge to
 * edge in SDK 58, so the window doesn't always resize for the keyboard).
 */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

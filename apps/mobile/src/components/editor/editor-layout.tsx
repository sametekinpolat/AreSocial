import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Room between the caret's line and the top of the toolbar. */
const CARET_GAP = 16;

/**
 * A full-screen writing layout (#180): the content scrolls, and the toolbar
 * rides on top of the keyboard while it's open (at the bottom of the screen
 * otherwise). The line being edited always scrolls into view above the
 * toolbar, following the caret, so nothing you type is hidden behind the
 * keyboard. Like the web's `sheet` layout, where the toolbar is pinned to the
 * bottom.
 */
export function EditorLayout({ children, toolbar }: { children: ReactNode; toolbar?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toolbarHeight, setToolbarHeight] = useState(56);

  return (
    <View className="flex-1 bg-canvas">
      <KeyboardAwareScrollView
        bottomOffset={(toolbar ? toolbarHeight : 0) + CARET_GAP}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
      >
        {children}
      </KeyboardAwareScrollView>
      {toolbar && (
        // With the keyboard open the toolbar sits right on it, so the safe-area
        // padding it needs at the bottom of the screen is taken back.
        <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>
          <View
            onLayout={(e) => setToolbarHeight(e.nativeEvent.layout.height - insets.bottom)}
            className="border-t border-line bg-surface pt-1.5"
            style={{ paddingBottom: insets.bottom + 6 }}
          >
            {toolbar}
          </View>
        </KeyboardStickyView>
      )}
    </View>
  );
}

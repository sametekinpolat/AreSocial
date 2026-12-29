import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TOAST_MS } from "@aresocial/shared/toast";
import { InlineAlert } from "./inline-alert";
import type { Tone } from "./tones";

/** Short confirmations at the bottom of the screen, like the web's toasts. Always read aloud (#447). */

type Toast = { id: number; message: string; tone: Tone };
/** Warnings stay as long as errors: they usually ask for something. */
const duration = (tone: Tone) =>
  tone === "success" ? TOAST_MS.success : tone === "danger" || tone === "warning" ? TOAST_MS.danger : TOAST_MS.info;

const ToastContext = createContext<((message: string, tone?: Tone) => void) | null>(null);

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside <ToastProvider>");
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);

  const show = useCallback((message: string, tone: Tone = "neutral") => {
    // Nothing to say, e.g. a request of an account that has signed out (#372).
    if (!message) return;
    const id = next.current++;
    setToasts((all) => [...all.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), duration(tone));
  }, []);

  const value = useMemo(() => show, [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <View pointerEvents="none" className="absolute inset-x-4 gap-2" style={{ bottom: insets.bottom + 16 }}>
        {toasts.map((t) => (
          <Animated.View key={t.id} entering={FadeInDown} exiting={FadeOutDown}>
            <InlineAlert tone={t.tone} announce className="border border-line bg-surface">
              {t.message}
            </InlineAlert>
          </Animated.View>
        ))}
      </View>
    </ToastContext.Provider>
  );
}

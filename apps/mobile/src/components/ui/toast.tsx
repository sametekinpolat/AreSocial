import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { FadeInDown, FadeInUp, FadeOutDown, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TOAST_MS } from "@aresocial/shared/toast";
import { InlineAlert } from "./inline-alert";
import type { Tone } from "./tones";

/**
 * Short confirmations at the bottom of the screen, like the web's toasts. Always read aloud (#447).
 * A modal is a window above the app's own, so each has a <ToastViewport>, and
 * the one opened last shows the toasts (#491).
 */

type Toast = { id: number; message: string; tone: Tone; /** The viewport that read it aloud: another one it moves to doesn't. */ readIn?: string };
/** Warnings stay as long as errors: they usually ask for something. */
const duration = (tone: Tone) =>
  tone === "success" ? TOAST_MS.success : tone === "danger" || tone === "warning" ? TOAST_MS.danger : TOAST_MS.info;
/** Between toasts at the top and the edge above them. */
const TOP_GAP = 8;

const ToastContext = createContext<((message: string, tone?: Tone) => void) | null>(null);
const ViewportContext = createContext<{
  toasts: Toast[];
  /** The viewport that shows them; null is the app's own, below every other. */
  top: string | null;
  /** Adds a viewport above the others; returns what removes it. */
  register: (viewport: string) => () => void;
  markRead: (toast: number, viewport: string) => void;
} | null>(null);

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside <ToastProvider>");
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [viewports, setViewports] = useState<string[]>([]);
  const next = useRef(0);

  const show = useCallback((message: string, tone: Tone = "neutral") => {
    // Nothing to say, e.g. a request of an account that has signed out (#372).
    if (!message) return;
    const id = next.current++;
    setToasts((all) => [...all.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), duration(tone));
  }, []);
  const register = useCallback((viewport: string) => {
    setViewports((all) => [...all, viewport]);
    return () => setViewports((all) => all.filter((v) => v !== viewport));
  }, []);
  const markRead = useCallback(
    (id: number, viewport: string) => setToasts((all) => all.map((t) => (t.id === id && !t.readIn ? { ...t, readIn: viewport } : t))),
    []
  );

  const top = viewports.at(-1) ?? null;
  const shown = useMemo(() => ({ toasts, top, register, markRead }), [toasts, top, register, markRead]);
  return (
    <ToastContext.Provider value={show}>
      <ViewportContext.Provider value={shown}>
        {children}
        {top === null && (
          <View pointerEvents="none" className="absolute inset-x-4 gap-2" style={{ bottom: insets.bottom + 16 }}>
            {toasts.map((t) => (
              <Animated.View key={t.id} entering={FadeInDown} exiting={FadeOutDown}>
                <ToastMessage toast={t} viewport="app" markRead={markRead} />
              </Animated.View>
            ))}
          </View>
        )}
      </ViewportContext.Provider>
    </ToastContext.Provider>
  );
}

/**
 * Shows the toasts while it is the last one opened (#491). Put it last in
 * every `Modal`, only while that is open, and in every screen that opens above
 * the app on an iPhone. It's at the top, clear of buttons and the keyboard.
 * `top` is where what is above it ends: the status bar when left out.
 */
export function ToastViewport({ top }: { top?: number }) {
  const insets = useSafeAreaInsets();
  const id = useId();
  const context = useContext(ViewportContext);
  const register = context?.register;
  useLayoutEffect(() => register?.(id), [register, id]);
  if (!context || context.top !== id) return null;
  return (
    <View pointerEvents="none" className="absolute inset-x-4 gap-2" style={{ top: (top ?? insets.top) + TOP_GAP }}>
      {context.toasts.map((t) => (
        <Animated.View key={t.id} entering={FadeInUp} exiting={FadeOutUp}>
          <ToastMessage toast={t} viewport={id} markRead={context.markRead} />
        </Animated.View>
      ))}
    </View>
  );
}

function ToastMessage({ toast: { id, message, tone, readIn }, viewport, markRead }: { toast: Toast; viewport: string; markRead: (toast: number, viewport: string) => void }) {
  useEffect(() => markRead(id, viewport), [id, viewport, markRead]);
  return (
    <InlineAlert tone={tone} announce={!readIn || readIn === viewport} className="border border-line bg-surface">
      {message}
    </InlineAlert>
  );
}

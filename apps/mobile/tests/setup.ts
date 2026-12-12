/** Secure storage is native-only: tests use an in-memory stand-in. */
jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
    __store: store,
  };
});

/**
 * Reanimated is native, and its own mock (4.7) still loads the native module.
 * This stand-in covers what the kit uses: values apply at once, no animation.
 */
jest.mock("react-native-worklets", () => ({ scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args) }));
jest.mock("react-native-reanimated", () => {
  const { View } = require("react-native");
  const layout = { duration: () => layout, delay: () => layout };
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: <T,>(component: T) => component },
    createAnimatedComponent: <T,>(component: T) => component,
    useSharedValue: (value: unknown) => {
      const shared = { value, set: (next: unknown) => void (shared.value = next), get: () => shared.value };
      return shared;
    },
    useAnimatedStyle: (fn: () => object) => fn(),
    useReducedMotion: () => false,
    // Used by the gesture library (pinch to zoom); gestures never fire in tests.
    useEvent: () => () => undefined,
    useHandler: () => ({ context: {}, doDependenciesDiffer: false, useWeb: false }),
    useComposedEventHandler: () => () => undefined,
    isSharedValue: () => false,
    withTiming: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
    withSequence: (...values: unknown[]) => values.at(-1),
    FadeInDown: layout,
    FadeOutDown: layout,
  };
});

/** Vibration is native: record calls instead (#176). */
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  performAndroidHapticsAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "light" },
  AndroidHaptics: { Virtual_Key: "virtual-key" },
}));

/** The in-app browser and the video player are native: record calls instead. */
jest.mock("expo-web-browser", () => ({
  openBrowserAsync: jest.fn(async () => ({ type: "opened" })),
  WebBrowserPresentationStyle: { PAGE_SHEET: "pageSheet" },
}));
jest.mock("expo-video", () => {
  const { View } = require("react-native");
  return { useVideoPlayer: jest.fn(() => ({ play: jest.fn() })), VideoView: View };
});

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
  const { useState } = require("react");
  /** A glide ends where the finger let go. */
  const GLIDE = Symbol("glide");
  const makeShared = (value: unknown) => {
    const shared = { value, set: (next: unknown) => void (next !== GLIDE && (shared.value = next)), get: () => shared.value };
    return shared;
  };
  const layout = { duration: () => layout, delay: () => layout };
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: <T,>(component: T) => component },
    createAnimatedComponent: <T,>(component: T) => component,
    useSharedValue: (value: unknown) => useState(() => makeShared(value))[0],
    useAnimatedStyle: (fn: () => object) => fn(),
    useReducedMotion: () => false,
    // Used by the gesture library (pinch to zoom).
    useEvent: () => () => undefined,
    useHandler: () => ({ context: {}, doDependenciesDiffer: false, useWeb: false }),
    useComposedEventHandler: () => () => undefined,
    isSharedValue: () => false,
    withTiming: (value: unknown) => value,
    withDecay: () => GLIDE,
    withRepeat: (value: unknown) => value,
    withSequence: (...values: unknown[]) => values.at(-1),
    FadeInDown: layout,
    FadeInUp: layout,
    FadeOutUp: layout,
    FadeOutDown: layout,
  };
});

/** React Native's own stand-in never says that a modal has closed (#491); see tests/mocks/modal.tsx. */
jest.mock("react-native/Libraries/Modal/Modal", () => require("./mocks/modal"));

/** Vibration is native: record calls instead (#176). */
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "light" },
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

/** The keyboard controller is native; its own Jest mock reports a closed keyboard. */
jest.mock("react-native-keyboard-controller", () => require("react-native-keyboard-controller/jest"));

// The native rich-text input has no JS fallback (see the mock for what it does instead).
jest.mock("react-native-enriched-html", () => require("./mocks/enriched-html"));

/** Push notifications are native (#273): inert stand-ins; tests/push.test.tsx mocks @/lib/push itself. */
jest.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ status: "undetermined" })),
  requestPermissionsAsync: jest.fn(async () => ({ status: "denied" })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: "ExponentPushToken[test]" })),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  setBadgeCountAsync: jest.fn(async () => true),
  setAutoServerRegistrationEnabledAsync: jest.fn(async () => undefined),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
}));

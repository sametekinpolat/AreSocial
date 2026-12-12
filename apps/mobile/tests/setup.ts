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
jest.mock("react-native-reanimated", () => {
  const { View } = require("react-native");
  const layout = { duration: () => layout, delay: () => layout };
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (value: unknown) => ({ value }),
    useAnimatedStyle: (fn: () => object) => fn(),
    useReducedMotion: () => false,
    withTiming: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
    FadeInDown: layout,
    FadeOutDown: layout,
  };
});

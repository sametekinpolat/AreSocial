/**
 * `EXPO_PUBLIC_*` variables are inlined into the bundle by Expo at build
 * time. Only these are readable in the app; never put secrets in them.
 */
declare const process: {
  env: {
    EXPO_PUBLIC_API_URL?: string;
  };
};

/** NativeWind's stylesheet, imported once by the root layout. */
declare module "*.css";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { View, useColorScheme, type ViewProps } from "react-native";
import * as SecureStore from "expo-secure-store";
import { vars } from "nativewind";
import { resolveCommunityColor, themeColors, type ColorScheme, type ThemeColors } from "@aresocial/shared/design";
import { warnUnknown } from "@aresocial/shared/unknown";

/**
 * Fills the colour variables behind `bg-surface`, `text-fg`, `bg-tint`...
 * from the shared tokens (#162): light or dark from the saved preference
 * (#269) or else the device setting, and the tint from a community when one
 * is given. Nest a <CommunityTheme> to
 * scope a community's colour, like the web's.
 */

type Theme = { scheme: ColorScheme; colors: ThemeColors };

const ThemeContext = createContext<Theme | null>(null);

/** Raw colours, for the few props that can't take a class (icons, placeholders, status bar). */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme must be used inside <ThemeProvider>");
  return theme;
}

function cssVars(colors: ThemeColors) {
  return vars(Object.fromEntries(Object.entries(colors).map(([role, value]) => [`--${role}`, value])));
}

function ThemeScope({ scheme, tint, style, ...props }: { scheme: ColorScheme; tint?: string | null } & ViewProps) {
  const value = useMemo(() => ({ scheme, colors: themeColors(scheme, tint) }), [scheme, tint]);
  return (
    <ThemeContext.Provider value={value}>
      <View style={[cssVars(value.colors), style]} {...props} />
    </ThemeContext.Provider>
  );
}

/** Light, dark, or follow the device ("system"); saved to the account like on the web. */
export type ThemePreference = "light" | "dark" | "system";

type PreferenceState = { preference: ThemePreference; setPreference(preference: ThemePreference): void };

const PreferenceContext = createContext<PreferenceState | null>(null);

/** The theme picked in Settings → Preferences (#269). */
export function useThemePreference(): PreferenceState {
  const state = useContext(PreferenceContext);
  if (!state) throw new Error("useThemePreference must be used inside <ThemeProvider>");
  return state;
}

/** Kept on the phone too, so the app opens in the right theme before the account loads. */
const PREFERENCE_KEY = "aresocial.theme";
const isPreference = (value: unknown): value is ThemePreference => value === "light" || value === "dark" || value === "system";

export function ThemeProvider({ children, scheme }: { children: ReactNode; scheme?: ColorScheme }) {
  const device = useColorScheme();
  const [preference, setState] = useState<ThemePreference>("system");

  useEffect(() => {
    let alive = true;
    void SecureStore.getItemAsync(PREFERENCE_KEY)
      .then((saved) => alive && isPreference(saved) && setState(saved))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    // The account may have a theme this app doesn't know yet (#444): keep the current one.
    if (!isPreference(next)) return warnUnknown("theme", next);
    setState(next);
    void SecureStore.setItemAsync(PREFERENCE_KEY, next).catch(() => {});
  }, []);

  const state = useMemo(() => ({ preference, setPreference }), [preference, setPreference]);
  const resolved: ColorScheme = scheme ?? (preference === "system" ? (device === "dark" ? "dark" : "light") : preference);
  return (
    <PreferenceContext.Provider value={state}>
      <ThemeScope scheme={resolved} style={{ flex: 1 }}>
        {children}
      </ThemeScope>
    </PreferenceContext.Provider>
  );
}

/** Scopes a community's colour: everything tinted inside follows it. */
export function CommunityTheme({ name, color, ...props }: { name: string; color?: string | null } & ViewProps) {
  const { scheme } = useTheme();
  return <ThemeScope scheme={scheme} tint={resolveCommunityColor(name, color)} {...props} />;
}

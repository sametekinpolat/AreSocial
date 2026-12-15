import { createContext, useContext, useMemo, type ReactNode } from "react";
import { View, useColorScheme, type ViewProps } from "react-native";
import { vars } from "nativewind";
import { resolveCommunityColor, themeColors, type ColorScheme, type ThemeColors } from "@aresocial/shared/design";

/**
 * Fills the colour variables behind `bg-surface`, `text-fg`, `bg-tint`...
 * from the shared tokens (#162): light or dark from the device setting, and
 * the tint from a community when one is given. Nest a <CommunityTheme> to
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

export function ThemeProvider({ children, scheme }: { children: ReactNode; scheme?: ColorScheme }) {
  const device = useColorScheme();
  return (
    <ThemeScope scheme={scheme ?? (device === "dark" ? "dark" : "light")} style={{ flex: 1 }}>
      {children}
    </ThemeScope>
  );
}

/** Scopes a community's colour: everything tinted inside follows it. */
export function CommunityTheme({ name, color, ...props }: { name: string; color?: string | null } & ViewProps) {
  const { scheme } = useTheme();
  return <ThemeScope scheme={scheme} tint={resolveCommunityColor(name, color)} {...props} />;
}

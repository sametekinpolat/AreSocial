import { Text } from "react-native";
import * as SecureStore from "expo-secure-store";
import { act, render, screen } from "@testing-library/react-native";
import { themeColors } from "@aresocial/shared/design";
import { CommunityTheme, ThemeProvider, useTheme, useThemePreference, type ThemePreference } from "@/theme/theme-provider";

function Probe({ id }: { id: string }) {
  const { scheme, colors } = useTheme();
  return <Text testID={id}>{`${scheme} ${colors.canvas} ${colors.tint} ${colors["tint-fg"]}`}</Text>;
}

describe("a theme newer than the app (#444)", () => {
  it("keeps the current one, and isn't saved", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    let setPreference!: (next: ThemePreference) => void;
    function Grab() {
      setPreference = useThemePreference().setPreference;
      return null;
    }
    await render(
      <ThemeProvider>
        <Grab />
        <Probe id="probe" />
      </ThemeProvider>
    );
    await act(async () => setPreference("dark"));
    await act(async () => setPreference("sepia" as never));
    expect(screen.getByTestId("probe")).toHaveTextContent(/^dark /);
    expect(await SecureStore.getItemAsync("aresocial.theme")).toBe("dark");
  });
});

describe("ThemeProvider", () => {
  it("uses the shared tokens for the chosen scheme", async () => {
    await render(
      <ThemeProvider scheme="dark">
        <Probe id="probe" />
      </ThemeProvider>
    );
    const dark = themeColors("dark");
    expect(screen.getByTestId("probe")).toHaveTextContent(`dark ${dark.canvas} ${dark.tint} ${dark["tint-fg"]}`);
  });

  it("scopes a community's colour inside <CommunityTheme>", async () => {
    await render(
      <ThemeProvider scheme="light">
        <Probe id="outside" />
        <CommunityTheme name="cs" color="#FF4A47">
          <Probe id="inside" />
        </CommunityTheme>
      </ThemeProvider>
    );
    const light = themeColors("light");
    const coral = themeColors("light", "#FF4A47");
    expect(screen.getByTestId("outside")).toHaveTextContent(`light ${light.canvas} ${light.tint}`, { exact: false });
    expect(screen.getByTestId("inside")).toHaveTextContent(`light ${coral.canvas} #FF4A47 ${coral["tint-fg"]}`);
  });
});

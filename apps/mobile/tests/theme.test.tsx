import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { themeColors } from "@aresocial/shared/design";
import { CommunityTheme, ThemeProvider, useTheme } from "@/theme/theme-provider";

function Probe({ id }: { id: string }) {
  const { scheme, colors } = useTheme();
  return <Text testID={id}>{`${scheme} ${colors.canvas} ${colors.tint} ${colors["tint-fg"]}`}</Text>;
}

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

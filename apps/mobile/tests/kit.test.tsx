import { fireEvent, render, screen } from "@testing-library/react-native";
import { Button, Field, InlineAlert, Input } from "@/components/ui";
import { ThemeProvider } from "@/theme/theme-provider";

const wrap = (ui: React.ReactElement) => render(<ThemeProvider scheme="light">{ui}</ThemeProvider>);

describe("kit", () => {
  it("presses a button, and not while it is loading or disabled", async () => {
    const onPress = jest.fn();
    const { rerender } = await wrap(<Button onPress={onPress}>Log in</Button>);
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(
      <ThemeProvider scheme="light">
        <Button onPress={onPress} loading>
          Log in
        </Button>
      </ThemeProvider>
    );
    await fireEvent.press(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("shows a field's error instead of its hint", async () => {
    await wrap(
      <Field label="Email" hint="We'll send a link." error="Enter a valid email.">
        <Input />
      </Field>
    );
    expect(screen.getByText("Enter a valid email.")).toBeOnTheScreen();
    expect(screen.queryByText("We'll send a link.")).toBeNull();
  });

  it("announces alerts", async () => {
    await wrap(<InlineAlert tone="danger">Wrong password.</InlineAlert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Wrong password.");
  });
});

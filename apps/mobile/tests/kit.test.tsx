import { fireEvent, render, screen } from "@testing-library/react-native";
import { Button, Field, InlineAlert, Input, UserBadge } from "@/components/ui";
import { LECTURER_BADGE } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";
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

  it("shows a message as an alert", async () => {
    await wrap(<InlineAlert tone="danger">Wrong password.</InlineAlert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Wrong password.");
  });

  it("shows an inline badge as an icon that explains itself when pressed (#304)", async () => {
    await render(
      <TestProviders client={testQueryClient()}>
        <UserBadge badge={LECTURER_BADGE} />
      </TestProviders>
    );
    const badge = screen.getByRole("button", { name: "Lecturer: Verified university staff" });
    expect(screen.queryByText("Lecturer")).toBeNull();
    expect(screen.queryByText("Verified university staff")).toBeNull();
    await fireEvent.press(badge);
    expect(screen.getByRole("header", { name: "Lecturer" })).toBeOnTheScreen();
    expect(screen.getByText("Verified university staff")).toBeOnTheScreen();
  });

  it("shows a full badge with its name (#304)", async () => {
    await render(
      <TestProviders client={testQueryClient()}>
        <UserBadge badge={LECTURER_BADGE} variant="full" />
      </TestProviders>
    );
    expect(screen.getByRole("button", { name: "Lecturer: Verified university staff" })).toHaveTextContent("Lecturer");
  });
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Register from "@/app/(auth)/register";
import { emailFieldState } from "@/components/auth/university-email-field";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({
  router: { replace: jest.fn() },
  useNavigation: () => ({ getParent: () => undefined }),
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/lib/api", () => ({
  api: {
    config: jest.fn(async () => ({ universityEmailDomains: ["istanbularel.edu.tr", "arel.edu.tr"], staffEmailDomains: ["arel.edu.tr"] })),
    auth: { register: jest.fn() },
  },
}));
jest.mock("@/hooks/use-username-availability", () => ({
  useUsernameAvailability: () => ({ status: "available" }),
  usernameBlocked: () => false,
}));
// zxcvbn loads by dynamic import, which jest can't run: 12+ characters pass here.
jest.mock("@/hooks/use-password-strength", () => ({
  usePasswordStrength: (password: string) => ({ strength: null, tooShort: password.length < 12, acceptable: password.length >= 12 }),
}));

const CONFIG = { universityEmailDomains: ["istanbularel.edu.tr", "arel.edu.tr"], staffEmailDomains: ["arel.edu.tr"] };
const STRONG = "correct-Horse-battery-staple-91";

describe("university email check (#274)", () => {
  it("tells university, staff, other and unfinished addresses apart", () => {
    expect(emailFieldState("", CONFIG)).toEqual({ status: "empty" });
    expect(emailFieldState("Ada@IstanbulArel.edu.tr ", CONFIG)).toEqual({ status: "checked", kind: "university", staff: false });
    expect(emailFieldState("ada@arel.edu.tr", CONFIG)).toEqual({ status: "checked", kind: "university", staff: true });
    expect(emailFieldState("ada@gmail.com", CONFIG)).toMatchObject({ status: "checked", kind: "other" });
    expect(emailFieldState("ada@", CONFIG)).toMatchObject({ status: "malformed" });
  });
});

describe("register screen (#274)", () => {
  const open = () =>
    render(
      <TestProviders client={testQueryClient()}>
        <Register />
      </TestProviders>
    );

  it("checks the email as it's typed and only blocks a malformed one", async () => {
    await open();
    expect(await screen.findByText("Use your university email (@istanbularel.edu.tr or @arel.edu.tr).")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Username"), "ada");
    await fireEvent.changeText(screen.getByLabelText("Password"), STRONG);
    await fireEvent.changeText(screen.getByLabelText("Confirm password"), STRONG);

    await fireEvent.changeText(screen.getByLabelText("Email"), "ada@arel");
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText("Email"), "ada@arel.edu.tr");
    expect(await screen.findByText("University email")).toBeOnTheScreen();
    expect(screen.getByText("Staff address: you can verify your staff title later.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();

    // Another domain warns but stays allowed: invited people sign up with it.
    await fireEvent.changeText(screen.getByLabelText("Email"), "ada@gmail.com");
    expect(screen.getByText("Not a university email. Only invited addresses can sign up with it.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
  });

  it("offers a fix for a near-miss domain", async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText("Email"), "ada@istanbularel.edu.com");
    await fireEvent.press(await screen.findByRole("button", { name: "Did you mean ada@istanbularel.edu.tr?" }));
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveDisplayValue("ada@istanbularel.edu.tr"));
    expect(api.config).toHaveBeenCalled();
  });
});

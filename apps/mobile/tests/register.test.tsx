import { router } from "expo-router";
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

  it("requires the policy agreements and sends the three choices (#308)", async () => {
    jest.mocked(api.auth.register).mockResolvedValue({ email: "ada@arel.edu.tr", emailSent: true, signupProof: null } as never);
    await open();
    await fireEvent.changeText(screen.getByLabelText("Username"), "ada");
    await fireEvent.changeText(screen.getByLabelText("Email"), "ada@arel.edu.tr");
    await fireEvent.changeText(screen.getByLabelText("Password"), STRONG);
    await fireEvent.changeText(screen.getByLabelText("Confirm password"), STRONG);

    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("You need to agree to the Terms of Service to create an account.")).toBeOnTheScreen();
    expect(api.auth.register).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("checkbox", { name: "I agree to the Terms of Service" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "I have read the Privacy Policy" }));
    expect(screen.getByRole("checkbox", { name: "Email me about AreSocial updates" })).not.toBeChecked();
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() =>
      expect(api.auth.register).toHaveBeenCalledWith(
        expect.objectContaining({ acceptTerms: true, acknowledgePrivacy: true, platformUpdateEmails: false })
      )
    );
  });

  it("opens the \"couldn't send\" screen when the email failed (#404)", async () => {
    jest.mocked(api.auth.register).mockResolvedValue({ email: "ada@arel.edu.tr", emailSent: false, signupProof: null } as never);
    await open();
    await fireEvent.changeText(screen.getByLabelText("Username"), "ada");
    await fireEvent.changeText(screen.getByLabelText("Email"), "ada@arel.edu.tr");
    await fireEvent.changeText(screen.getByLabelText("Password"), STRONG);
    await fireEvent.changeText(screen.getByLabelText("Confirm password"), STRONG);
    await fireEvent.press(screen.getByRole("checkbox", { name: "I agree to the Terms of Service" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "I have read the Privacy Policy" }));
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({ pathname: "/check-email", params: { email: "ada@arel.edu.tr", sent: "0" } })
    );
  });

  it("offers a fix for a near-miss domain", async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText("Email"), "ada@istanbularel.edu.com");
    await fireEvent.press(await screen.findByRole("button", { name: "Did you mean ada@istanbularel.edu.tr?" }));
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveDisplayValue("ada@istanbularel.edu.tr"));
    expect(api.config).toHaveBeenCalled();
  });
});

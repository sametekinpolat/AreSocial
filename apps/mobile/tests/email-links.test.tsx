import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { ApiRequestError } from "@aresocial/shared/client";
import ConfirmEmailScreen from "@/app/(app)/confirm-email";
import ResetPasswordScreen from "@/app/(app)/reset-password";
import VerifyEmailScreen from "@/app/(app)/verify";
import VerifyStaffScreen from "@/app/(app)/verify-staff";
import { api } from "@/lib/api";
import { signupProofStore } from "@/lib/signup-proof";
import { useSession } from "@/providers/session";
import { TestProviders, testQueryClient } from "./providers";

const mockParams: { token?: string } = {};
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ getParent: () => undefined }),
  Stack: { Screen: () => null },
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/lib/api", () => ({
  api: {
    auth: {
      emailLinks: {
        checkSignUp: jest.fn(),
        verifyEmail: jest.fn(),
        refuseSignUp: jest.fn(),
        checkReset: jest.fn(),
        resetPassword: jest.fn(),
        checkEmail: jest.fn(),
        confirmEmail: jest.fn(),
        refuseEmail: jest.fn(),
        checkStaff: jest.fn(),
        verifyStaff: jest.fn(),
        refuseStaff: jest.fn(),
      },
    },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));
// zxcvbn loads by dynamic import, which jest can't run: any 12+ character password passes here.
jest.mock("@/hooks/use-password-strength", () => ({
  usePasswordStrength: (password: string, { min = 12 }: { min?: number } = {}) => ({
    strength: null,
    tooShort: password.length < min,
    acceptable: password.length >= min,
  }),
}));

const reload = jest.fn(async () => {});
const forget = jest.fn(async () => {});
const adoptSignIn = jest.fn(async () => {});
const signIn = jest.fn(async (): Promise<"signed_in" | "two_factor"> => "signed_in");
const device = () => ({ deviceName: "Pixel 8", platform: "android" as const });
const session = (status: "signed-in" | "signed-out") =>
  jest
    .mocked(useSession)
    .mockReturnValue({ status, reload, forget, adoptSignIn, signIn, device, user: null } as unknown as ReturnType<typeof useSession>);

const open = (Screen: () => React.ReactElement, token?: string) => {
  mockParams.token = token;
  return render(
    <TestProviders client={testQueryClient()}>
      <Screen />
    </TestProviders>
  );
};

const STRONG = "correct-Horse-battery-staple-91";

beforeEach(async () => {
  jest.clearAllMocks();
  await signupProofStore.clear();
  session("signed-out");
});

describe("email links in the app (#272)", () => {
  const signUp = (over: object = {}) =>
    jest.mocked(api.auth.emailLinks.checkSignUp).mockResolvedValue({ username: "ada", verified: false, sameDevice: false, ...over });

  it("names the account and verifies only with its password, then logs in (#397)", async () => {
    signUp();
    jest.mocked(api.auth.emailLinks.verifyEmail).mockResolvedValue({ status: "verified", email: "ada@arel.edu.tr", message: "Your email is verified. Log in to continue." });
    await open(VerifyEmailScreen, "tok-1");
    expect(await screen.findByText(/verifies the account u\/ada/)).toBeOnTheScreen();
    expect(api.auth.emailLinks.verifyEmail).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Password"), STRONG);
    await fireEvent.press(screen.getByRole("button", { name: "Verify and log in" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(api.auth.emailLinks.verifyEmail).toHaveBeenCalledWith("tok-1", { password: STRONG });
    expect(signIn).toHaveBeenCalledWith("ada@arel.edu.tr", STRONG);
  });

  it("asks for the two-factor code when the account uses one", async () => {
    signUp();
    jest.mocked(api.auth.emailLinks.verifyEmail).mockResolvedValue({ status: "verified", email: "ada@arel.edu.tr", message: "ok" });
    signIn.mockResolvedValueOnce("two_factor");
    await open(VerifyEmailScreen, "tok-1");
    await fireEvent.changeText(await screen.findByLabelText("Password"), STRONG);
    await fireEvent.press(screen.getByRole("button", { name: "Verify and log in" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/two-factor"));
  });

  it("shows a wrong password and stays on the form", async () => {
    signUp();
    jest.mocked(api.auth.emailLinks.verifyEmail).mockRejectedValue(new ApiRequestError("FORBIDDEN", "That isn't this account's password.", 403));
    await open(VerifyEmailScreen, "tok-1");
    await fireEvent.changeText(await screen.findByLabelText("Password"), "wrong");
    await fireEvent.press(screen.getByRole("button", { name: "Verify and log in" }));
    expect(await screen.findByText("That isn't this account's password.")).toBeOnTheScreen();
    expect(signIn).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "I didn't sign up" })).toBeOnTheScreen();
  });

  it("cancels a sign-up someone else made", async () => {
    signUp();
    jest.mocked(api.auth.emailLinks.refuseSignUp).mockResolvedValue({ message: "ok" });
    await open(VerifyEmailScreen, "tok-1");
    await fireEvent.press(await screen.findByRole("button", { name: "I didn't sign up" }));
    expect(await screen.findByText("Sign-up cancelled")).toBeOnTheScreen();
    expect(api.auth.emailLinks.refuseSignUp).toHaveBeenCalledWith("tok-1");
    expect(api.auth.emailLinks.verifyEmail).not.toHaveBeenCalled();
  });

  it("says when the account is verified already", async () => {
    signUp({ verified: true });
    await open(VerifyEmailScreen, "tok-1");
    expect(await screen.findByText("Your email was already verified. Log in to continue.")).toBeOnTheScreen();
  });

  it("signs in from the link on the phone that registered (#306)", async () => {
    await signupProofStore.set({ email: "ada@arel.edu.tr", proof: "proof-1" });
    const signedIn = {
      status: "signed_in" as const,
      message: "Your email is verified. Welcome!",
      user: { id: "u1", username: "ada", name: null },
      onboarding: { mustSetPassword: false, mustChooseUsername: false, needsUsername: false, complete: true },
      accessToken: "a",
      accessTokenExpiresAt: new Date().toISOString(),
      refreshToken: "r",
    };
    signUp({ sameDevice: true });
    jest.mocked(api.auth.emailLinks.verifyEmail).mockResolvedValue(signedIn);
    await open(VerifyEmailScreen, "tok-1");
    await fireEvent.press(await screen.findByRole("button", { name: "Verify my email" }));
    await waitFor(() => expect(adoptSignIn).toHaveBeenCalledWith(signedIn));
    expect(api.auth.emailLinks.checkSignUp).toHaveBeenCalledWith("tok-1", "proof-1");
    expect(api.auth.emailLinks.verifyEmail).toHaveBeenCalledWith("tok-1", { proof: "proof-1", deviceName: "Pixel 8", platform: "android" });
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("says when the token is missing", async () => {
    await open(VerifyEmailScreen);
    expect(screen.getByText("This link is missing its token.")).toBeOnTheScreen();
  });

  it("resets the password from the link and signs this phone out", async () => {
    session("signed-in");
    jest.mocked(api.auth.emailLinks.checkReset).mockResolvedValue({ email: "ada@example.test", username: "ada", minLength: 12 });
    jest.mocked(api.auth.emailLinks.resetPassword).mockResolvedValue({ message: "Your password is changed. Log in with your new password." });
    await open(ResetPasswordScreen, "tok-4");
    await fireEvent.changeText(await screen.findByLabelText("New password"), STRONG);
    await fireEvent.changeText(screen.getByLabelText("Confirm password"), STRONG);
    await fireEvent.press(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByText("Your password is changed. Log in with your new password.")).toBeOnTheScreen();
    expect(api.auth.emailLinks.resetPassword).toHaveBeenCalledWith({ token: "tok-4", password: STRONG, confirm: STRONG });
    expect(forget).toHaveBeenCalled();
  });

  it("offers a new reset link when the link is bad", async () => {
    jest.mocked(api.auth.emailLinks.checkReset).mockRejectedValue(new ApiRequestError("INVALID", "This link has expired.", 400));
    await open(ResetPasswordScreen, "old");
    expect(await screen.findByText("This link has expired.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Request a new link" }));
    expect(router.replace).toHaveBeenCalledWith("/forgot-password");
  });
});

describe("the confirm step (#393)", () => {
  const email = (yours: boolean) => ({ kind: "contact" as const, username: "ada", email: "new@example.test", yours });
  const staff = (yours: boolean) => ({ kind: "staff" as const, username: "ada", email: "ada@uni.edu.tr", title: "Professor", yours });

  it("shows an email change, and applies it only on the button", async () => {
    session("signed-in");
    jest.mocked(api.auth.emailLinks.checkEmail).mockResolvedValue(email(true));
    jest.mocked(api.auth.emailLinks.confirmEmail).mockResolvedValue({ email: "new@example.test", kind: "contact", message: "Your email is updated" });
    await open(ConfirmEmailScreen, "tok-3");
    expect(await screen.findByText("u/ada")).toBeOnTheScreen();
    expect(screen.getByText("new@example.test")).toBeOnTheScreen();
    expect(api.auth.emailLinks.confirmEmail).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Confirm email" }));
    expect(await screen.findByText("You'll sign in with new@example.test from now on.")).toBeOnTheScreen();
    expect(api.auth.emailLinks.confirmEmail).toHaveBeenCalledWith("tok-3");
    await waitFor(() => expect(reload).toHaveBeenCalled());
  });

  it("asks to log in as the account that asked when signed out", async () => {
    jest.mocked(api.auth.emailLinks.checkStaff).mockResolvedValue(staff(false));
    await open(VerifyStaffScreen, "tok-2");
    await fireEvent.press(await screen.findByRole("button", { name: "Log in as u/ada to confirm" }));
    expect(router.push).toHaveBeenCalledWith("/login");
    expect(screen.getByText("Professor")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Confirm my title" })).toBeNull();
  });

  it("can't be confirmed from another account", async () => {
    session("signed-in");
    jest.mocked(api.auth.emailLinks.checkStaff).mockResolvedValue(staff(false));
    await open(VerifyStaffScreen, "tok-2");
    expect(await screen.findByText("You're logged in to another account. Log in as u/ada to confirm this.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Confirm my title" })).toBeNull();
  });

  it("lets anyone with the link refuse it", async () => {
    jest.mocked(api.auth.emailLinks.checkStaff).mockResolvedValue(staff(false));
    jest.mocked(api.auth.emailLinks.refuseStaff).mockResolvedValue({ message: "ok" });
    await open(VerifyStaffScreen, "tok-2");
    await fireEvent.press(await screen.findByRole("button", { name: "I didn't ask for this" }));
    expect(await screen.findByText("Nothing was changed, and the link no longer works.")).toBeOnTheScreen();
    expect(api.auth.emailLinks.refuseStaff).toHaveBeenCalledWith("tok-2");
    expect(api.auth.emailLinks.verifyStaff).not.toHaveBeenCalled();
  });

  it("shows the server's error for a used link, and says when the token is missing", async () => {
    jest.mocked(api.auth.emailLinks.checkStaff).mockRejectedValue(new ApiRequestError("NOT_FOUND", "This link is invalid or was already used.", 404));
    await open(VerifyStaffScreen, "tok-2");
    expect(await screen.findByText("This link is invalid or was already used.")).toBeOnTheScreen();
    await open(ConfirmEmailScreen);
    expect(screen.getByText("This link is missing its token.")).toBeOnTheScreen();
  });
});

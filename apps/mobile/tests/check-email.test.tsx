import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import CheckEmail from "@/app/(auth)/check-email";
import { api } from "@/lib/api";
import { signupProofStore } from "@/lib/signup-proof";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { TestProviders, testQueryClient } from "./providers";

const mockParams: { email?: string; sent?: string; unverified?: string } = {};
jest.mock("expo-router", () => {
  const { useEffect } = require("react");
  return {
    router: { replace: jest.fn() },
    useLocalSearchParams: () => mockParams,
    useNavigation: () => ({ getParent: () => undefined }),
    // The screen is on top in these tests.
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock("@/lib/api", () => ({
  api: { auth: { resendVerification: jest.fn(), verificationStatus: jest.fn() } },
}));
// The real schedule waits seconds; the order of checks is what's tested.
jest.mock("@aresocial/shared/verification-status", () => ({
  verificationPollDelay: () => 5,
  verificationPollActive: () => true,
}));

const open = async (params: typeof mockParams) => {
  Object.assign(mockParams, { email: undefined, sent: undefined, unverified: undefined }, params);
  await render(
    <TestProviders client={testQueryClient()}>
      <CheckEmail />
    </TestProviders>
  );
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(async () => {
  jest.clearAllMocks();
  await signupProofStore.clear();
});

describe("check your email (#306)", () => {
  it("moves on to login, email filled in, once the email is verified elsewhere", async () => {
    await signupProofStore.set({ email: "ada@arel.edu.tr", proof: "proof-1" });
    jest
      .mocked(api.auth.verificationStatus)
      .mockResolvedValueOnce({ status: "pending" })
      .mockResolvedValue({ status: "verified", email: "ada@arel.edu.tr" });
    await open({ email: "ada@arel.edu.tr", sent: "1" });
    expect(await screen.findByText(/Open it on this phone and you're in/)).toBeOnTheScreen();
    // The link can open the app or a browser, so the screen doesn't say which.
    expect(screen.queryByText(/website/)).toBeNull();

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({ pathname: "/login", params: { email: "ada@arel.edu.tr", verified: "1" } })
    );
    expect(api.auth.verificationStatus).toHaveBeenCalledWith("proof-1");
    expect(await signupProofStore.get()).toBeNull();
  });

  it("doesn't poll after logging in unverified", async () => {
    await signupProofStore.set({ email: "ada@arel.edu.tr", proof: "proof-1" });
    await open({ email: "ada@arel.edu.tr", unverified: "1" });
    expect(await screen.findByText("Confirm your email first")).toBeOnTheScreen();
    await sleep(50);
    expect(api.auth.verificationStatus).not.toHaveBeenCalled();
  });

  it("doesn't poll for an email this phone didn't register", async () => {
    await signupProofStore.set({ email: "ada@arel.edu.tr", proof: "proof-1" });
    await open({ email: "someone@arel.edu.tr", sent: "1" });
    expect(await screen.findByText(/Open it, then come back and log in/)).toBeOnTheScreen();
    await sleep(50);
    expect(api.auth.verificationStatus).not.toHaveBeenCalled();
  });
});

describe("when the email couldn't be sent (#404)", () => {
  it("says so without blaming the spam folder, and offers to send it again", async () => {
    jest.mocked(api.auth.resendVerification).mockResolvedValue({ message: "We'll try to send a new link." });
    await open({ email: "ada@arel.edu.tr", sent: "0" });
    expect(await screen.findByText("Your account is ready")).toBeOnTheScreen();
    expect(screen.getByText(/We couldn't send the confirmation link to ada@arel.edu.tr/)).toBeOnTheScreen();
    expect(screen.queryByText(/spam/i)).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Resend email" }));
    expect(await screen.findByText("We'll try to send a new link.")).toBeOnTheScreen();
    // The same wait as the server's limit (#406).
    expect(screen.getByText(`Resend in ${AUTH_LIMITS.resendWaitSeconds}s`)).toBeOnTheScreen();
  });
});

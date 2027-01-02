import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { DeletionPlanResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import DeleteAccountScreen from "@/app/(app)/delete-account";
import AccountDeletionScreen from "@/app/account-deletion";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";

/** Deleting your account in the app (#144). */

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: { me: { deletion: { plan: jest.fn(), request: jest.fn(), cancel: jest.fn() } } },
}));
const mockSession = {
  status: "signed-in",
  deletion: null as null | { scheduledAt: string; removesContent: boolean },
  forget: jest.fn(async () => {}),
  reload: jest.fn(async () => {}),
  updateAccount: jest.fn(),
  signOut: jest.fn(async () => {}),
};
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);
const button = (name: string | RegExp) => screen.getByRole("button", { name });

const plan = (overrides: Partial<DeletionPlanResponse> = {}): DeletionPlanResponse => ({
  username: "ada",
  hasPassword: true,
  communities: [
    { id: "c1", name: "cs_students", newOwner: { id: "u2", username: "maya" }, via: "moderator" },
    { id: "c2", name: "chess", newOwner: null, via: "closed" },
  ],
  isGlobalModerator: false,
  isLastGlobalModerator: false,
  scheduledAt: null,
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  mockSession.status = "signed-in";
  mockSession.deletion = null;
  jest.mocked(api.me.deletion.plan).mockResolvedValue(plan());
  jest.mocked(api.me.deletion.request).mockResolvedValue({ scheduledAt: "2027-01-14T10:00:00.000Z", message: "Scheduled." });
  jest.mocked(api.me.deletion.cancel).mockResolvedValue({ message: "Deletion cancelled." });
});

describe("Delete account", () => {
  it("shows who gets each community, then deletes after the username and password", async () => {
    await wrap(<DeleteAccountScreen />);
    expect(await screen.findByText("Goes to u/maya, its longest-serving moderator.")).toBeOnTheScreen();
    expect(screen.getByText("You're its only member, so it will be closed.")).toBeOnTheScreen();
    // Said before confirming, like on the web (#413).
    expect(screen.getByText(/If you have a university address, it can't be used to open a new account/)).toBeOnTheScreen();

    const submit = button("Delete my account");
    expect(submit.props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent(screen.getByLabelText("Also remove my posts and comments"), "valueChange", true);
    await fireEvent.changeText(screen.getByLabelText("Your username"), "ada");
    await fireEvent.changeText(screen.getByLabelText("Your password"), "secret-pass-1");
    await fireEvent.press(button("Delete my account"));

    await waitFor(() =>
      expect(api.me.deletion.request).toHaveBeenCalledWith({ confirmUsername: "ada", password: "secret-pass-1", removeContent: true })
    );
    expect(mockSession.forget).toHaveBeenCalledWith(expect.stringMatching(/scheduled for deletion/));
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("shows the server's refusal and stays signed in", async () => {
    jest.mocked(api.me.deletion.request).mockRejectedValue(new ApiRequestError("INVALID", "Your password is incorrect.", 400));
    await wrap(<DeleteAccountScreen />);
    await fireEvent.changeText(await screen.findByLabelText("Your username"), "ada");
    await fireEvent.changeText(screen.getByLabelText("Your password"), "wrong-pass-1");
    await fireEvent.press(button("Delete my account"));
    expect(await screen.findByText("Your password is incorrect.")).toBeOnTheScreen();
    expect(mockSession.forget).not.toHaveBeenCalled();
  });

  it("stops the last global moderator", async () => {
    jest.mocked(api.me.deletion.plan).mockResolvedValue(plan({ isGlobalModerator: true, isLastGlobalModerator: true }));
    await wrap(<DeleteAccountScreen />);
    expect(await screen.findByText(/You're the last global moderator/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Your username"), "ada");
    await fireEvent.changeText(screen.getByLabelText("Your password"), "secret-pass-1");
    expect(button("Delete my account").props.accessibilityState).toMatchObject({ disabled: true });
  });

  it("opens the data download in the app's settings, over the form", async () => {
    await wrap(<DeleteAccountScreen />);
    await fireEvent.press(await screen.findByRole("link", { name: "Download your data" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/settings", params: { section: "privacy" } });
    expect(screen.getByText(/Wait for your copy before you delete your account/)).toBeOnTheScreen();
    expect(screen.queryByText(/website/)).toBeNull();
  });

  it("sends accounts without a password to the app's settings to set one", async () => {
    jest.mocked(api.me.deletion.plan).mockResolvedValue(plan({ hasPassword: false }));
    await wrap(<DeleteAccountScreen />);
    expect(await screen.findByText(/Your account has no password/)).toBeOnTheScreen();
    expect(screen.queryByText(/website/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete my account" })).toBeNull();
    await fireEvent.press(button("Set a password"));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/settings", params: { section: "account" } });
  });
});

describe("the pending-deletion screen", () => {
  it("cancels the deletion and reloads the account", async () => {
    mockSession.deletion = { scheduledAt: "2027-01-14T22:00:00.000Z", removesContent: false };
    await wrap(<AccountDeletionScreen />);
    // The Istanbul day, like the web and the email (#493).
    expect(screen.getByText("Your account will be deleted on 15 January 2027")).toBeOnTheScreen();
    await fireEvent.press(button("Cancel deletion"));
    await waitFor(() => expect(api.me.deletion.cancel).toHaveBeenCalled());
    expect(mockSession.reload).toHaveBeenCalled();
    expect(await screen.findByText("Deletion cancelled. Welcome back!")).toBeOnTheScreen();
  });

  it("signs out", async () => {
    mockSession.deletion = { scheduledAt: "2027-01-14T10:00:00.000Z", removesContent: true };
    await wrap(<AccountDeletionScreen />);
    expect(screen.getByText(/posts and comments are hidden until then/)).toBeOnTheScreen();
    await fireEvent.press(button("Sign out"));
    expect(mockSession.signOut).toHaveBeenCalled();
  });
});

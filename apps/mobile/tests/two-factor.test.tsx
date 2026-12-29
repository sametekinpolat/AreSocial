import type { ReactNode } from "react";
import { Alert, Linking, Share, type AlertButton } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { TrustedDeviceItem, TwoFactorStatus } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import { router } from "expo-router";
import TwoFactorLogin from "@/app/(auth)/two-factor";
import TwoFactorSettings from "@/app/(app)/two-factor-settings";
import { TwoFactorHomePrompt } from "@/components/auth/two-factor-prompt";
import { TrustedDevices } from "@/components/settings/trusted-devices";
import { TwoFactorCard } from "@/components/settings/two-factor-card";
import { api } from "@/lib/api";
import { trustedDeviceStore } from "@/lib/trusted-device";
import { useSession, type SecondStep } from "@/providers/session";
import { TestProviders, testQueryClient } from "./providers";

/** The app's two-factor screens (#350): the code step, Settings, remembered devices and the prompts. */

let mockParams: Record<string, string> = {};
const mockPrevent = jest.fn();
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ getParent: () => undefined }),
  usePreventRemove: (prevent: boolean) => mockPrevent(prevent),
  Stack: { Screen: () => null },
}));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock("@/lib/api", () => ({
  api: {
    config: jest.fn(),
    me: {
      twoFactor: {
        get: jest.fn(),
        startTotp: jest.fn(),
        startEmail: jest.fn(),
        confirm: jest.fn(),
        emailCode: jest.fn(),
        remove: jest.fn(),
        renewCodes: jest.fn(),
        turnOff: jest.fn(),
        cancelReset: jest.fn(),
      },
      trustedDevices: { list: jest.fn(), forget: jest.fn(), forgetAll: jest.fn() },
    },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));

const Clipboard = jest.requireMock("expo-clipboard") as { setStringAsync: jest.Mock };
const twoFactor = api.me.twoFactor;
const finishSecondStep = jest.fn(async () => {});
const emailSignInCode = jest.fn(async () => "We sent a code to a•••@example.com.");

const step = (overrides: Partial<SecondStep> = {}): SecondStep => ({
  challenge: "c1",
  methods: ["totp", "email"],
  notice: null,
  error: null,
  ...overrides,
});
const asGuest = (secondStep: SecondStep | null) =>
  jest.mocked(useSession).mockReturnValue({ status: "signed-out", user: null, secondStep, finishSecondStep, emailSignInCode } as never);

const status = (overrides: Partial<TwoFactorStatus> = {}): TwoFactorStatus => ({
  enabled: false,
  methods: [],
  recoveryCodesLeft: 0,
  required: false,
  suggested: false,
  pendingResetAt: null,
  ...overrides,
});
const on = (overrides: Partial<TwoFactorStatus> = {}) =>
  status({ enabled: true, methods: [{ method: "totp", addedAt: "2026-12-01T10:00:00.000Z" }], recoveryCodesLeft: 8, ...overrides });

const CODES = ["k7m2p-x9q4w", "h3n8r-v6t2y"];
const show = (ui: ReactNode) => render(<TestProviders client={testQueryClient()}>{ui}</TestProviders>);
const press = async (name: string) => fireEvent.press(await screen.findByRole("button", { name }));
const type = async (label: string, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);

beforeEach(async () => {
  jest.clearAllMocks();
  mockParams = {};
  (jest.requireMock("expo-secure-store") as { __store: Map<string, string> }).__store.clear();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.mocked(useSession).mockReturnValue({ status: "signed-in", user: { id: "u1", username: "ada" } } as never);
  jest.mocked(api.config).mockResolvedValue({ supportEmail: null } as never);
  jest.mocked(twoFactor.get).mockResolvedValue(status());
});

describe("the code step", () => {
  it("signs in with the authenticator code, remembering the phone only when asked", async () => {
    asGuest(step());
    await show(<TwoFactorLogin />);
    const input = await screen.findByLabelText("Authenticator code");
    expect(input.props).toMatchObject({ keyboardType: "number-pad", autoComplete: "one-time-code", textContentType: "oneTimeCode" });
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    await type("Authenticator code", "123 456");
    await press("Continue");
    expect(finishSecondStep).toHaveBeenLastCalledWith("123 456", false);

    await fireEvent.press(screen.getByRole("checkbox"));
    await press("Continue");
    expect(finishSecondStep).toHaveBeenLastCalledWith("123 456", true);
  });

  it("emails a code, and takes a recovery code", async () => {
    asGuest(step());
    await show(<TwoFactorLogin />);
    await press("Email me a code");
    expect(await screen.findByText("We sent a code to a•••@example.com.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Code from your email")).toBeOnTheScreen();
    await press("Use a recovery code");
    await type("Recovery code", "k7m2p-x9q4w");
    await press("Continue");
    expect(finishSecondStep).toHaveBeenCalledWith("k7m2p-x9q4w", false);
  });

  it("offers emailed codes only to accounts that use them", async () => {
    asGuest(step({ methods: ["totp"] }));
    await show(<TwoFactorLogin />);
    expect(await screen.findByLabelText("Authenticator code")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Email me a code" })).toBeNull();
  });

  it("shows the server's message for a wrong code and empties the field", async () => {
    asGuest(step());
    finishSecondStep.mockRejectedValueOnce(new ApiRequestError("INVALID", "That code isn't right. Check it and try again.", 400));
    await show(<TwoFactorLogin />);
    await type("Authenticator code", "000000");
    await press("Continue");
    expect(await screen.findByText("That code isn't right. Check it and try again.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Authenticator code").props.value).toBe("");
  });

  it("goes back to the password when the step is over", async () => {
    asGuest(null);
    await show(<TwoFactorLogin />);
    await waitFor(() => expect(router.dismissTo).toHaveBeenCalledWith("/login"));
  });

  it("explains recovery codes, with the support address when there is one", async () => {
    asGuest(step());
    jest.mocked(api.config).mockResolvedValue({ supportEmail: "help@example.com" } as never);
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show(<TwoFactorLogin />);
    expect(screen.queryByText(/you got 10 recovery codes/)).toBeNull();
    await press("Lost access?");
    expect(screen.getByText(/you got 10 recovery codes/)).toBeOnTheScreen();
    await press("help@example.com");
    expect(openURL).toHaveBeenCalledWith("mailto:help@example.com");
  });
});

describe("changing it in Settings", () => {
  const TOTP = { secret: "JBSWY3DPEHPK3PXP", uri: "otpauth://totp/AreSocial:ada?secret=JBSWY3DPEHPK3PXP" };

  it("turns on the authenticator app, and holds the recovery codes until they're saved", async () => {
    mockParams = { task: "add" };
    jest.mocked(twoFactor.startTotp).mockRejectedValueOnce(new ApiRequestError("INVALID", "Your password is incorrect.", 400)).mockResolvedValueOnce(TOTP);
    jest.mocked(twoFactor.confirm).mockResolvedValue({ message: "Two-factor authentication is on. Other devices were signed out.", recoveryCodes: CODES });
    await trustedDeviceStore.set("stale-token");
    const openURL = jest.spyOn(Linking, "openURL").mockRejectedValueOnce(new Error("no app"));
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    await show(<TwoFactorSettings />);

    await type("Your password", "wrong");
    await press("Continue");
    expect(await screen.findByText("Your password is incorrect.")).toBeOnTheScreen();
    await type("Your password", "right");
    await press("Continue");
    await waitFor(() => expect(twoFactor.startTotp).toHaveBeenLastCalledWith("right"));

    await press("Open in authenticator app");
    expect(openURL).toHaveBeenCalledWith(TOTP.uri);
    expect(await screen.findByText("No authenticator app opened. Copy the key into yours instead.")).toBeOnTheScreen();
    expect(screen.getByText("JBSW Y3DP EHPK 3PXP")).toBeOnTheScreen();
    await press("Copy key");
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(TOTP.secret);

    // Finishing refetches the status; the codes must stay on screen.
    jest.mocked(twoFactor.get).mockResolvedValue(on());
    await type("6-digit code", "123456");
    await press("Turn on");
    expect(await screen.findByText(CODES[0])).toBeOnTheScreen();
    expect(twoFactor.confirm).toHaveBeenCalledWith("totp", "123456");
    expect(await trustedDeviceStore.get()).toBeNull();
    expect(mockPrevent).toHaveBeenLastCalledWith(true);
    expect(router.back).not.toHaveBeenCalled();

    await press("Copy");
    expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith(CODES.join("\n"));
    await press("Share");
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining(CODES[1]) });
    expect(screen.getByRole("button", { name: "Done" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("checkbox"));
    await press("Done");
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(mockPrevent).toHaveBeenLastCalledWith(false);
  });

  it("turns on email codes, and sends another", async () => {
    mockParams = { task: "add" };
    jest.mocked(twoFactor.startEmail).mockResolvedValue({ message: "We sent a code to a•••@example.com." });
    jest.mocked(twoFactor.emailCode).mockResolvedValue({ message: "We sent another." });
    jest.mocked(twoFactor.confirm).mockResolvedValue({ message: "On.", recoveryCodes: CODES });
    await show(<TwoFactorSettings />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Email codes" }));
    await type("Your password", "right");
    await press("Continue");
    expect(await screen.findByText("We sent a code to a•••@example.com.")).toBeOnTheScreen();
    await press("Send a new code");
    expect(await screen.findByText("We sent another.")).toBeOnTheScreen();
    await type("6-digit code", "654321");
    await press("Turn on");
    await waitFor(() => expect(twoFactor.confirm).toHaveBeenCalledWith("email", "654321"));
  });

  it("removes a method with the password and a code", async () => {
    mockParams = { task: "remove", method: "email" };
    jest.mocked(twoFactor.get).mockResolvedValue(on({ methods: [...on().methods, { method: "email", addedAt: "2026-12-02T10:00:00.000Z" }] }));
    jest.mocked(twoFactor.remove).mockResolvedValue({ message: "Email codes removed.", recoveryCodes: undefined });
    await show(<TwoFactorSettings />);
    await type("Your password", "right");
    await type("Authenticator code", "123456");
    await press("Remove");
    await waitFor(() => expect(twoFactor.remove).toHaveBeenCalledWith("email", { password: "right", code: "123456" }));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it("makes new recovery codes, and turns it off with one of them", async () => {
    jest.mocked(twoFactor.get).mockResolvedValue(on());
    jest.mocked(twoFactor.renewCodes).mockResolvedValue({ message: "New codes.", recoveryCodes: CODES });
    mockParams = { task: "codes" };
    const first = await show(<TwoFactorSettings />);
    await type("Your password", "right");
    await type("Authenticator code", "123456");
    await press("Make new codes");
    expect(await screen.findByText(CODES[1])).toBeOnTheScreen();
    await first.unmount();

    await trustedDeviceStore.set("stale-token");
    jest.mocked(twoFactor.turnOff).mockResolvedValue({ message: "Off.", recoveryCodes: undefined });
    mockParams = { task: "off" };
    await show(<TwoFactorSettings />);
    await type("Your password", "right");
    await press("Use a recovery code");
    await type("Recovery code", CODES[0]);
    await press("Turn off");
    await waitFor(() => expect(twoFactor.turnOff).toHaveBeenCalledWith({ password: "right", code: CODES[0] }));
    await waitFor(async () => expect(await trustedDeviceStore.get()).toBeNull());
  });
});

describe("the Settings card", () => {
  it("offers to turn it on, and asks for a password first where there is none", async () => {
    const first = await show(<TwoFactorCard hasPassword />);
    await press("Turn on two-factor authentication");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/two-factor-settings", params: { task: "add" } });
    await first.unmount();

    await show(<TwoFactorCard hasPassword={false} />);
    expect(await screen.findByText(/^Set a password above first/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Turn on two-factor authentication" })).toBeNull();
  });

  it("lists a method newer than the app, without Remove (#444)", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.mocked(twoFactor.get).mockResolvedValue(on({ methods: [...on().methods, { method: "passkey" as never, addedAt: "2026-12-02T10:00:00.000Z" }] }));
    await show(<TwoFactorCard hasPassword />);
    expect(await screen.findByText("Another method")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove another method" })).toBeNull();
    expect(screen.getByRole("button", { name: "Remove authenticator app" })).toBeOnTheScreen();
  });

  it("lists the methods, keeps the last one, and warns about few recovery codes", async () => {
    jest.mocked(twoFactor.get).mockResolvedValue(on({ recoveryCodesLeft: 2 }));
    await show(<TwoFactorCard hasPassword />);
    expect(await screen.findByText("Only 2 left")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove authenticator app" })).toBeNull();
    await press("Add email codes");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/two-factor-settings", params: { task: "add", method: "email" } });
  });

  it("shows a moderator's waiting reset and cancels it", async () => {
    jest.mocked(twoFactor.get).mockResolvedValue(on({ pendingResetAt: "2026-12-26T12:00:00.000Z" }));
    jest.mocked(twoFactor.cancelReset).mockResolvedValue({ message: "Reset cancelled. Your two-factor authentication stays on." });
    await show(<TwoFactorCard hasPassword />);
    expect(await screen.findByText(/The AreSocial team was asked to turn this off/)).toBeOnTheScreen();
    expect(await screen.findByText(/It happens on 26 Dec 2026, 15:00 \(Istanbul time\)\./)).toBeOnTheScreen();
    await press("Cancel the reset");
    expect(await screen.findByText("Reset cancelled. Your two-factor authentication stays on.")).toBeOnTheScreen();
  });
});

describe("remembered devices", () => {
  const device = (id: string, overrides: Partial<TrustedDeviceItem> = {}): TrustedDeviceItem => ({
    id,
    kind: "mobile",
    label: "Pixel 8",
    createdAt: "2026-12-01T10:00:00.000Z",
    lastUsedAt: "2026-12-20T10:00:00.000Z",
    expiresAt: "2026-12-31T10:00:00.000Z",
    current: false,
    ...overrides,
  });
  const confirmAlert = async (text: string) => {
    const choice = (jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[]).find((b) => b.text === text)!;
    await act(async () => choice.onPress?.());
  };

  it("marks this phone with its own token, and drops the token when it's forgotten", async () => {
    await trustedDeviceStore.set("this-phone");
    jest.mocked(api.me.trustedDevices.list).mockResolvedValue({
      items: [device("d1", { current: true }), device("d2", { kind: "web", label: "Chrome on Windows" })],
    });
    jest.mocked(api.me.trustedDevices.forget).mockResolvedValue(undefined);
    await show(<TrustedDevices />);
    expect(await screen.findByText("This device")).toBeOnTheScreen();
    expect(api.me.trustedDevices.list).toHaveBeenCalledWith("this-phone");

    await press("Forget Chrome on Windows");
    await confirmAlert("Forget");
    await waitFor(() => expect(api.me.trustedDevices.forget).toHaveBeenCalledWith("d2"));
    expect(await trustedDeviceStore.get()).toBe("this-phone");

    await press("Forget Pixel 8");
    await confirmAlert("Forget");
    await waitFor(async () => expect(await trustedDeviceStore.get()).toBeNull());
  });
});

describe("the home prompts", () => {
  it("asks a global moderator to set it up, with no way to put it off", async () => {
    jest.mocked(twoFactor.get).mockResolvedValue(status({ required: true }));
    await show(<TwoFactorHomePrompt />);
    expect(await screen.findByText("Set up two-factor authentication")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Not now" })).toBeNull();
    await press("Set it up");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/settings", params: { section: "account" } });
  });

  it("suggests it to community moderators and staff until they say not now, per account", async () => {
    jest.mocked(twoFactor.get).mockResolvedValue(status({ suggested: true }));
    const first = await show(<TwoFactorHomePrompt />);
    expect(await screen.findByText("Protect your account")).toBeOnTheScreen();
    await press("Not now");
    await waitFor(() => expect(screen.queryByText("Protect your account")).toBeNull());
    await first.unmount();

    const again = await show(<TwoFactorHomePrompt />);
    await waitFor(() => expect(twoFactor.get).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(screen.queryByText("Protect your account")).toBeNull();
    await again.unmount();

    // Someone else on this phone still sees theirs.
    jest.mocked(useSession).mockReturnValue({ status: "signed-in", user: { id: "u2", username: "bo" } } as never);
    await show(<TwoFactorHomePrompt />);
    expect(await screen.findByText("Protect your account")).toBeOnTheScreen();
  });
});

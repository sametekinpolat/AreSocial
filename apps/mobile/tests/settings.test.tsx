import { Alert, Linking, type AlertButton } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import type { DataExportResponse, EmailAddresses, MySettingsResponse, StaffVerificationResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import DeleteAccountScreen from "@/app/(app)/delete-account";
import SettingsScreen from "@/app/(app)/settings";
import { router } from "expo-router";
import { settingsKeys } from "@/hooks/use-settings";
import { api } from "@/lib/api";
import { appPathForLink, rememberLinkTarget } from "@/lib/deep-links";
import { pickProfileImage, uploader } from "@/lib/uploads";
import { useSession } from "@/providers/session";
import { TestProviders, testQueryClient } from "./providers";

const mockParams: { section?: string } = {};
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), setParams: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  usePathname: () => "/settings",
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/links", () => ({ openLink: jest.fn(), siteUrl: (path: string) => `http://192.168.1.20:3000${path}` }));
jest.mock("@/lib/uploads", () => ({ pickProfileImage: jest.fn(), uploader: { upload: jest.fn() } }));
jest.mock("@/lib/api", () => ({
  api: {
    me: {
      updateProfile: jest.fn(),
      deletion: { plan: jest.fn() },
      sessions: { list: jest.fn(), end: jest.fn(), endOthers: jest.fn() },
      twoFactor: { emailCode: jest.fn(), get: jest.fn(async () => ({ enabled: false, methods: [], recoveryCodesLeft: 0, required: false, suggested: false, pendingResetAt: null })) },
      trustedDevices: { list: jest.fn(async () => ({ items: [] })) },
      email: { get: jest.fn(), addContact: jest.fn(), cancelContact: jest.fn(), useUniversity: jest.fn() },
      universityEmail: { change: jest.fn(), cancel: jest.fn() },
      settings: {
        get: jest.fn(),
        setImages: jest.fn(),
        setTheme: jest.fn(),
        changePassword: jest.fn(),
        addPassword: jest.fn(),
        dataExport: { get: jest.fn(), request: jest.fn(), download: jest.fn() },
        staff: { get: jest.fn(), verify: jest.fn(), cancel: jest.fn(), changeTitle: jest.fn() },
      },
    },
    config: jest.fn(async () => ({ universityEmailDomains: ["istanbularel.edu.tr", "arel.edu.tr"], staffEmailDomains: ["arel.edu.tr"] })),
  },
}));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));
jest.mock("@/hooks/use-password-strength", () => ({
  usePasswordStrength: (password: string) => ({ strength: null, tooShort: password.length < 12, acceptable: password.length >= 12 }),
}));

const reload = jest.fn(async () => {});
const signIn = (signedIn = true) =>
  jest.mocked(useSession).mockReturnValue({
    status: signedIn ? "signed-in" : "signed-out",
    user: signedIn ? { id: "u-ada", username: "ada", name: "Ada", image: null } : null,
    reload,
    updateAccount: jest.fn(),
  } as unknown as ReturnType<typeof useSession>);

const settings = (overrides: Partial<MySettingsResponse> = {}): MySettingsResponse => ({
  username: "ada",
  name: "Ada",
  email: "ada@example.com",
  emailVerified: true,
  pendingEmail: null,
  image: null,
  bannerImageUrl: null,
  createdAt: "2026-03-01T10:00:00.000Z",
  postKarma: 1200,
  commentKarma: 300,
  hasPassword: true,
  theme: "system",
  ...overrides,
});

const addresses = (overrides: Partial<EmailAddresses> = {}): EmailAddresses => ({
  email: "ada@istanbularel.edu.tr",
  universityEmail: "ada@istanbularel.edu.tr",
  universityEmailVerified: true,
  pendingEmail: null,
  pendingUniversityEmail: null,
  contactIsUniversity: true,
  onlyUniversityEmail: true,
  ...overrides,
});

const lecturer = { id: "b-lect", name: "Lecturer", description: "", icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" } as const;
const professor = { ...lecturer, id: "b-prof", name: "Professor" } as const;
const staff = (overrides: Partial<StaffVerificationResponse> = {}): StaffVerificationResponse => ({
  enabled: true,
  domains: ["uni.edu.tr"],
  titles: [lecturer, professor],
  current: null,
  pending: null,
  ...overrides,
});

let client: QueryClient;
const open = async (section?: string) => {
  mockParams.section = section;
  return render(
    <TestProviders client={client}>
      <SettingsScreen />
    </TestProviders>
  );
};

/** Presses an Alert button, as the native dialog would. */
const pressAlert = async (text: string) => {
  const choice = (jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[]).find((b) => b.text === text)!;
  await act(async () => choice.onPress?.());
};

beforeEach(() => {
  jest.clearAllMocks();
  (jest.requireMock("expo-secure-store") as { __store: Map<string, string> }).__store.delete("aresocial.theme");
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  client = testQueryClient();
  signIn();
  jest.mocked(api.me.settings.get).mockResolvedValue(settings());
  jest.mocked(api.me.settings.staff.get).mockResolvedValue(staff());
  jest.mocked(api.me.settings.dataExport.get).mockResolvedValue({ latest: null, nextRequestAt: null });
  jest.mocked(api.me.sessions.list).mockResolvedValue({ sessions: [] });
  jest.mocked(api.me.email.get).mockResolvedValue(addresses());
});

describe("settings: profile (#269)", () => {
  it("shows the account info and saves the display name, refreshing the account", async () => {
    jest.mocked(api.me.updateProfile).mockResolvedValue({ user: { id: "u-ada", username: "ada", name: "Ada Lovelace" } });
    await open();
    expect((await screen.findAllByText("u/ada")).length).toBeGreaterThan(0);
    expect(screen.getByText("1.5k (1.2k post · 300 comment)")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Display name"), "Ada Lovelace");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.me.updateProfile).toHaveBeenCalledWith({ name: "Ada Lovelace" }));
    await waitFor(() => expect(reload).toHaveBeenCalled());
  });

  it("uploads a new avatar picked from the library, then applies it", async () => {
    const photo = { uri: "file:///avatar.jpg", name: "avatar.jpg", type: "image/jpeg", size: 1000 };
    jest.mocked(pickProfileImage).mockResolvedValue({ files: [photo] });
    jest.mocked(uploader.upload).mockResolvedValue({ mediaId: "m-avatar", url: null });
    jest.mocked(api.me.settings.setImages).mockResolvedValue({ image: "https://media.test/a.webp", bannerImageUrl: null, message: "Profile images updated." });
    await open();
    await fireEvent.press(await screen.findByRole("button", { name: "Change avatar" }));
    await pressAlert("Choose from library");
    expect(pickProfileImage).toHaveBeenCalledWith("library", "AVATAR");

    await fireEvent.press(await screen.findByRole("button", { name: "Save images" }));
    await waitFor(() => expect(api.me.settings.setImages).toHaveBeenCalledWith({ avatarId: "m-avatar", bannerId: undefined }));
    expect(uploader.upload).toHaveBeenCalledWith(photo, "AVATAR", expect.anything());
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(await screen.findByText("Profile images updated.")).toBeOnTheScreen();
  });

  it("refuses a photo that breaks the upload rules before uploading", async () => {
    jest.mocked(pickProfileImage).mockResolvedValue({ files: [{ uri: "file:///big.jpg", name: "big.jpg", type: "image/jpeg", size: 500 * 1024 * 1024 }] });
    await open();
    await fireEvent.press(await screen.findByRole("button", { name: "Change banner" }));
    await pressAlert("Take a photo");
    expect(pickProfileImage).toHaveBeenCalledWith("camera", "BANNER");
    expect(await screen.findByText(/That file is over/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Save images" })).toBeNull();
  });

  it("asks guests to log in and stays here for after (#272)", async () => {
    signIn(false);
    await open();
    expect(screen.getByText("Log in to see your settings")).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("opens sign-in by itself when a link led here, once (#272)", async () => {
    signIn(false);
    rememberLinkTarget(appPathForLink("https://aresocial.test/settings"));
    await open();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/login"));
    expect(router.push).toHaveBeenCalledTimes(1);
  });
});

describe("settings: preferences (#269)", () => {
  it("saves the theme to the account", async () => {
    jest.mocked(api.me.settings.setTheme).mockResolvedValue({ message: "Preferences saved" });
    await open("preferences");
    await fireEvent.press(screen.getByRole("tab", { name: "Dark" }));
    expect(api.me.settings.setTheme).toHaveBeenCalledWith("dark");
    expect(screen.getByRole("tab", { name: "Dark" })).toBeSelected();
  });

  it("puts the old theme back when saving fails", async () => {
    jest.mocked(api.me.settings.setTheme).mockRejectedValue(new ApiRequestError("INTERNAL", "Couldn't save your preferences.", 500));
    await open("preferences");
    await fireEvent.press(screen.getByRole("tab", { name: "Light" }));
    expect(await screen.findByText("Couldn't save your preferences.")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Auto" })).toBeSelected();
  });
});

describe("settings: account (#269)", () => {
  it("adds a personal contact email and shows the server's errors (#274)", async () => {
    jest
      .mocked(api.me.email.addContact)
      .mockRejectedValueOnce(new ApiRequestError("CONFLICT", "That email is already in use.", 409))
      .mockResolvedValueOnce({ message: "We sent a confirmation link to ada@example.com." });
    await open("account");
    expect(await screen.findByText(/only email, and it may close after you graduate/)).toBeOnTheScreen();
    // The password is asked for once an address is typed (#394).
    expect(screen.queryByLabelText("Your password")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Add a personal email"), "taken@example.com");
    expect(screen.getAllByRole("button", { name: "Send link" })[0]).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Your password"), "my-password");
    await fireEvent.press(screen.getAllByRole("button", { name: "Send link" })[0]);
    expect(await screen.findByText("That email is already in use.")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Add a personal email"), "ada@example.com");
    await fireEvent.press(screen.getAllByRole("button", { name: "Send link" })[0]);
    await waitFor(() => expect(api.me.email.addContact).toHaveBeenLastCalledWith({ email: "ada@example.com", password: "my-password" }));
    expect(await screen.findByText("We sent a confirmation link to ada@example.com.")).toBeOnTheScreen();
  });

  it("keeps an address being typed when a refresh fails (#374)", async () => {
    await open("account");
    await fireEvent.changeText(await screen.findByLabelText("Add a personal email"), "ada@exam");
    jest.mocked(api.me.email.get).mockRejectedValue(new ApiRequestError("NETWORK", "Can't reach AreSocial. Check your connection and try again.", 0));
    await act(async () => client.invalidateQueries({ queryKey: settingsKeys.email }));
    await waitFor(() => expect(client.getQueryState(settingsKeys.email)?.status).toBe("error"));
    await act(() => new Promise((drawn) => setTimeout(drawn, 0)));
    expect(screen.getByLabelText("Add a personal email")).toHaveProp("value", "ada@exam");
    expect(screen.queryByText("Can't reach AreSocial. Check your connection and try again.")).toBeNull();
  });

  it("offers to try again when the addresses don't load (#374)", async () => {
    jest.mocked(api.me.email.get).mockRejectedValueOnce(new ApiRequestError("NETWORK", "Can't reach AreSocial. Check your connection and try again.", 0));
    await open("account");
    expect(await screen.findByText("Can't reach AreSocial. Check your connection and try again.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Add a personal email")).toBeOnTheScreen();
  });

  it("asks for a code too when two-factor authentication is on (#394)", async () => {
    jest.mocked(api.me.twoFactor.get).mockResolvedValueOnce({
      enabled: true,
      methods: [{ method: "email", addedAt: "2026-12-01T10:00:00.000Z" }],
      recoveryCodesLeft: 10,
      required: false,
      suggested: false,
      pendingResetAt: null,
    });
    jest.mocked(api.me.twoFactor.emailCode).mockResolvedValue({ message: "We sent a code to a•••@istanbularel.edu.tr." });
    jest.mocked(api.me.email.addContact).mockResolvedValue({ message: "We sent a confirmation link to ada@example.com." });
    await open("account");
    await fireEvent.changeText(await screen.findByLabelText("Add a personal email"), "ada@example.com");
    await fireEvent.changeText(screen.getByLabelText("Your password"), "my-password");
    const send = () => screen.getAllByRole("button", { name: "Send link" })[0];
    expect(send()).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Send a new code" }));
    expect(await screen.findByText("We sent a code to a•••@istanbularel.edu.tr.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Code from your email"), "123456");
    await fireEvent.press(send());
    await waitFor(() =>
      expect(api.me.email.addContact).toHaveBeenCalledWith({ email: "ada@example.com", password: "my-password", code: "123456" })
    );
  });

  it("asks for a password first on an account without one (#394)", async () => {
    jest.mocked(api.me.settings.get).mockResolvedValue(settings({ hasPassword: false }));
    await open("account");
    expect(await screen.findByText(/^Set a password first\./)).toBeOnTheScreen();
    expect(screen.queryByLabelText("Add a personal email")).toBeNull();
  });

  it("shows a pending contact change and cancels it", async () => {
    jest.mocked(api.me.email.get).mockResolvedValue(addresses({ pendingEmail: "ada@example.com" }));
    jest.mocked(api.me.email.cancelContact).mockResolvedValue({ message: "Email change cancelled" });
    await open("account");
    expect(await screen.findByText(/Check ada@example.com for a confirmation link/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Cancel change" }));
    await waitFor(() => expect(api.me.email.cancelContact).toHaveBeenCalled());
  });

  it("switches the contact email back to the university address", async () => {
    const personal = addresses({ email: "ada@example.com", contactIsUniversity: false, onlyUniversityEmail: false });
    jest.mocked(api.me.email.get).mockResolvedValue(personal);
    jest.mocked(api.me.email.useUniversity).mockResolvedValue(addresses({ onlyUniversityEmail: false }));
    await open("account");
    expect(await screen.findByText("Use ada@istanbularel.edu.tr instead.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Use my university email" }));
    await waitFor(() => expect(api.me.email.useUniversity).toHaveBeenCalled());
    await waitFor(() => expect(reload).toHaveBeenCalled());
  });

  it("changes the university email to another university address", async () => {
    jest.mocked(api.me.universityEmail.change).mockResolvedValue({ message: "We sent a confirmation link to ada@arel.edu.tr." });
    await open("account");
    await fireEvent.press(await screen.findByRole("button", { name: "Change to another university address" }));
    await fireEvent.changeText(screen.getByLabelText("New university email"), "ada@arel.edu.tr");
    await fireEvent.changeText(screen.getByLabelText("Your password"), "my-password");
    const buttons = screen.getAllByRole("button", { name: "Send link" });
    await fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(api.me.universityEmail.change).toHaveBeenCalledWith({ email: "ada@arel.edu.tr", password: "my-password" }));
    expect(await screen.findByText("We sent a confirmation link to ada@arel.edu.tr.")).toBeOnTheScreen();
  });

  it("verifies a staff title with a staff email", async () => {
    jest.mocked(api.me.settings.staff.verify).mockResolvedValue({ granted: false, message: "We sent a confirmation link to ada@uni.edu.tr." });
    await open("account");
    await fireEvent.press(await screen.findByRole("button", { name: "Lecturer" }));
    await fireEvent.changeText(screen.getByLabelText("Staff email"), "ada@uni.edu.tr");
    await fireEvent.press(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(api.me.settings.staff.verify).toHaveBeenCalledWith({ badgeId: "b-lect", email: "ada@uni.edu.tr" }));
    expect(await screen.findByText("We sent a confirmation link to ada@uni.edu.tr.")).toBeOnTheScreen();
  });

  it("lets a self-verified staff member change title", async () => {
    jest.mocked(api.me.settings.staff.get).mockResolvedValue(staff({ current: { ...lecturer, selfVerified: true } }));
    jest.mocked(api.me.settings.staff.changeTitle).mockResolvedValue({ message: "Your title is now Professor." });
    await open("account");
    await fireEvent.press(await screen.findByRole("button", { name: "Professor" }));
    await fireEvent.press(screen.getByRole("button", { name: "Save title" }));
    await waitFor(() => expect(api.me.settings.staff.changeTitle).toHaveBeenCalledWith("b-prof"));
  });
});

describe("settings: password (#269)", () => {
  const STRONG = "a-Much-Stronger-passphrase-42";

  it("changes the password here, shows the server's errors, and keeps this phone signed in", async () => {
    jest
      .mocked(api.me.settings.changePassword)
      .mockRejectedValueOnce(new ApiRequestError("INVALID", "Your current password is incorrect.", 400))
      .mockResolvedValueOnce({ message: "Password changed. Other devices were signed out." });
    await open("account");
    expect(await screen.findByText(/this phone stays signed in/)).toBeOnTheScreen();
    const save = () => screen.getByRole("button", { name: "Change password" });
    await fireEvent.changeText(screen.getByLabelText("Current password"), "old-password");
    await fireEvent.changeText(screen.getByLabelText("New password"), STRONG);
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), "different");
    expect(screen.getByText("Passwords don't match yet.")).toBeOnTheScreen();
    expect(save()).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), STRONG);
    await waitFor(() => expect(save()).toBeEnabled());
    await fireEvent.press(save());
    expect(await screen.findByText("Your current password is incorrect.")).toBeOnTheScreen();

    await fireEvent.press(save());
    await waitFor(() =>
      expect(api.me.settings.changePassword).toHaveBeenLastCalledWith({ currentPassword: "old-password", password: STRONG, confirm: STRONG })
    );
    expect(await screen.findByText("Password changed. Other devices were signed out.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Current password")).toHaveDisplayValue("");
    expect(api.me.sessions.list).toHaveBeenCalledTimes(2);
    // The server cancels pending email and staff links (#395), so those cards reload too.
    expect(api.me.email.get).toHaveBeenCalledTimes(2);
    expect(api.me.settings.staff.get).toHaveBeenCalledTimes(2);
  });

  it("sets a first password on an account without one", async () => {
    jest.mocked(api.me.settings.get).mockResolvedValue(settings({ hasPassword: false }));
    jest.mocked(api.me.settings.addPassword).mockResolvedValue({ message: "Password set." });
    await open("account");
    expect(await screen.findByText("Set a password")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Current password")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Password"), STRONG);
    await fireEvent.changeText(screen.getByLabelText("Confirm password"), STRONG);
    const save = screen.getByRole("button", { name: "Set password" });
    await waitFor(() => expect(save).toBeEnabled());
    await fireEvent.press(save);
    await waitFor(() => expect(api.me.settings.addPassword).toHaveBeenCalledWith({ password: STRONG, confirm: STRONG }));
    expect(await screen.findByText("Password set.")).toBeOnTheScreen();
  });

  it("shows the delete form underneath once a first password is set", async () => {
    const plan = { username: "ada", hasPassword: false, communities: [], isGlobalModerator: false, isLastGlobalModerator: false, scheduledAt: null };
    jest.mocked(api.me.deletion.plan).mockResolvedValue(plan);
    jest.mocked(api.me.settings.get).mockResolvedValue(settings({ hasPassword: false }));
    jest.mocked(api.me.settings.addPassword).mockImplementation(async () => {
      jest.mocked(api.me.deletion.plan).mockResolvedValue({ ...plan, hasPassword: true });
      return { message: "Password set." };
    });
    mockParams.section = "account";
    await render(
      <TestProviders client={client}>
        <DeleteAccountScreen />
        <SettingsScreen />
      </TestProviders>
    );
    expect(await screen.findByText(/Your account has no password/)).toBeOnTheScreen();
    await fireEvent.changeText(await screen.findByLabelText("Password"), STRONG);
    await fireEvent.changeText(screen.getByLabelText("Confirm password"), STRONG);
    const save = screen.getByRole("button", { name: "Set password" });
    await waitFor(() => expect(save).toBeEnabled());
    await fireEvent.press(save);
    expect(await screen.findByRole("button", { name: "Delete my account" })).toBeOnTheScreen();
    expect(screen.queryByText(/Your account has no password/)).toBeNull();
  });
});

describe("settings: devices (#266, #269)", () => {
  const device = (overrides: object) => ({
    id: "s1",
    kind: "mobile" as const,
    label: "Ada's iPhone",
    platform: "iOS",
    createdAt: "2026-12-01T10:00:00.000Z",
    lastUsedAt: "2026-12-16T10:00:00.000Z",
    ip: "88.230.10.4",
    city: "Istanbul",
    country: "Turkey",
    network: null,
    current: true,
    ...overrides,
  });

  it("lists this phone and signs another browser out after confirming", async () => {
    jest.mocked(api.me.sessions.list).mockResolvedValue({
      sessions: [device({}), device({ id: "w1", kind: "web", label: "Chrome on Windows", platform: "Windows", current: false })],
    });
    jest.mocked(api.me.sessions.end).mockResolvedValue(undefined);
    await open("account");
    expect(await screen.findByText("This device")).toBeOnTheScreen();
    expect(screen.getAllByText("Istanbul, Turkey · 88.230.10.4").length).toBe(2);
    expect(screen.queryByRole("button", { name: "Sign out Ada's iPhone" })).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Sign out Chrome on Windows" }));
    await pressAlert("Sign out");
    await waitFor(() => expect(api.me.sessions.end).toHaveBeenCalledWith("web", "w1"));
  });

  it("signs out every other device", async () => {
    jest.mocked(api.me.sessions.list).mockResolvedValue({ sessions: [device({}), device({ id: "s2", label: "Pixel", current: false })] });
    jest.mocked(api.me.sessions.endOthers).mockResolvedValue(undefined);
    await open("account");
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out all" }));
    await pressAlert("Sign out all");
    await waitFor(() => expect(api.me.sessions.endOthers).toHaveBeenCalled());
  });
});

describe("settings: privacy (#269)", () => {
  it("asks for a copy of your data", async () => {
    jest.mocked(api.me.settings.dataExport.request).mockResolvedValue({ message: "We're preparing your data. We'll email you when it's ready." });
    await open("privacy");
    await fireEvent.press(await screen.findByRole("button", { name: "Request my data" }));
    await waitFor(() => expect(api.me.settings.dataExport.request).toHaveBeenCalled());
    expect(await screen.findByText("We're preparing your data. We'll email you when it's ready.")).toBeOnTheScreen();
  });

  it("downloads a ready copy through a fresh link, and waits before a new one", async () => {
    const ready: DataExportResponse = {
      latest: {
        status: "READY",
        requestedAt: "2026-12-15T10:00:00.000Z",
        readyAt: "2026-12-15T10:05:00.000Z",
        expiresAt: "2026-12-22T10:05:00.000Z",
        sizeBytes: 12 * 1024 * 1024,
        failureReason: null,
      },
      nextRequestAt: "2026-12-22T10:00:00.000Z",
    };
    jest.mocked(api.me.settings.dataExport.get).mockResolvedValue(ready);
    jest.mocked(api.me.settings.dataExport.download).mockResolvedValue({ url: "https://s3.test/vault/data.zip" });
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await open("privacy");
    expect(await screen.findByText("Your data is ready · 12 MB")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Request a new copy" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith("https://s3.test/vault/data.zip"));
  });
});

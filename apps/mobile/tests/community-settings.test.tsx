import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { CommunitySettingsResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import CommunitySettingsScreen from "@/app/(app)/community-settings/[name]";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";

/** Community settings in the app (#271): rules, the moderator team and the community's status. */

const mockParams: Record<string, string | undefined> = { name: "cs_students" };
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    communities: {
      settings: {
        get: jest.fn(),
        addRule: jest.fn(),
        editRule: jest.fn(),
        deleteRule: jest.fn(),
        reorderRules: jest.fn(),
        addModerator: jest.fn(),
        setPermissions: jest.fn(),
        removeModerator: jest.fn(),
        setClosed: jest.fn(),
        transfer: jest.fn(),
        delete: jest.fn(),
      },
    },
  },
}));
const mockSession = { status: "signed-in", user: { id: "u-me", username: "me", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

let client: QueryClient;
const wrap = () => render(<TestProviders client={client}><CommunitySettingsScreen /></TestProviders>);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const settings = jest.mocked(api.communities.settings);
const pressAlert = async (text: string) => {
  const choice = (jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[]).find((b) => b.text === text)!;
  await act(async () => choice.onPress?.());
};

const OWNER = { isGlobalModerator: false, isCommunityOwner: true, canManageSettings: true, canGovernCommunity: true };

function makeSettings(overrides: Partial<CommunitySettingsResponse> = {}): CommunitySettingsResponse {
  return {
    community: { id: "c1", name: "cs_students", ownerId: "u-me", isClosed: false },
    permissions: OWNER,
    rules: [
      { id: "r1", title: "Be kind", description: "No insults.", displayOrder: 0 },
      { id: "r2", title: "No spam", description: null, displayOrder: 1 },
    ],
    flairs: [],
    flairRequired: false,
    moderators: [
      { userId: "u-me", username: "me", image: null, isOwner: true, canManagePosts: true, canRestrictUsers: true, canManageSettings: true },
      { userId: "u-ada", username: "ada", image: null, isOwner: false, canManagePosts: true, canRestrictUsers: false, canManageSettings: false },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert");
  client = testQueryClient();
  settings.get.mockResolvedValue(makeSettings());
  for (const fn of Object.values(settings)) if (fn !== settings.get) (fn as jest.Mock).mockResolvedValue({ message: "Saved." });
});

describe("rules", () => {
  it("adds a rule with a description", async () => {
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: "Add" }));
    await fireEvent.changeText(screen.getByLabelText("Rule title"), " Cite sources ");
    await fireEvent.changeText(screen.getByLabelText("Rule description"), "Link where it came from.");
    await fireEvent.press(button("Add rule"));
    await waitFor(() => expect(settings.addRule).toHaveBeenCalledWith("cs_students", { title: "Cite sources", description: "Link where it came from." }));
    expect(await screen.findByText("Saved.")).toBeOnTheScreen();
  });

  it("edits, moves and deletes rules", async () => {
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: 'Edit "No spam"' }));
    expect(screen.getByLabelText("Rule title").props.value).toBe("No spam");
    await fireEvent.changeText(screen.getByLabelText("Rule title"), "No spam or ads");
    await fireEvent.press(button("Save rule"));
    await waitFor(() => expect(settings.editRule).toHaveBeenCalledWith("cs_students", "r2", { title: "No spam or ads", description: null }));

    await fireEvent.press(button('Move "No spam" up'));
    await waitFor(() => expect(settings.reorderRules).toHaveBeenCalledWith("cs_students", ["r2", "r1"]));
    expect(button('Move "Be kind" up')).toBeDisabled();

    await fireEvent.press(button('Delete "Be kind"'));
    await pressAlert("Delete");
    await waitFor(() => expect(settings.deleteRule).toHaveBeenCalledWith("cs_students", "r1"));
  });
});

describe("moderator team", () => {
  it("changes a moderator's permissions and removes them", async () => {
    await wrap();
    await fireEvent(await screen.findByLabelText("Members permission for u/ada"), "valueChange", true);
    await waitFor(() =>
      expect(settings.setPermissions).toHaveBeenCalledWith("cs_students", "u-ada", { canManagePosts: true, canRestrictUsers: true, canManageSettings: false })
    );
    await fireEvent.press(button("Remove u/ada"));
    await pressAlert("Remove");
    await waitFor(() => expect(settings.removeModerator).toHaveBeenCalledWith("cs_students", "u-ada"));
  });

  it("adds a moderator with the chosen permissions", async () => {
    await wrap();
    await fireEvent.changeText(await screen.findByLabelText("New moderator's username"), "bo");
    await fireEvent(screen.getByLabelText("Rules permission for the new moderator"), "valueChange", true);
    await fireEvent.press(button("Add moderator"));
    await waitFor(() =>
      expect(settings.addModerator).toHaveBeenCalledWith("cs_students", "bo", { canManagePosts: true, canRestrictUsers: false, canManageSettings: true })
    );
  });

  it("shows only the rules to a moderator who can't manage the team", async () => {
    settings.get.mockResolvedValue(makeSettings({ permissions: { ...OWNER, isCommunityOwner: false, canGovernCommunity: false }, moderators: [] }));
    await wrap();
    expect(await screen.findByText("Be kind")).toBeOnTheScreen();
    expect(screen.queryByText("Moderator team")).toBeNull();
    expect(screen.queryByText("Danger zone")).toBeNull();
  });
});

describe("status and danger zone", () => {
  it("closes with a reason after asking, and reopens", async () => {
    await wrap();
    await fireEvent.changeText(await screen.findByLabelText("Reason for closing"), "Semester over");
    await fireEvent.press(button("Close community"));
    await pressAlert("Close");
    await waitFor(() => expect(settings.setClosed).toHaveBeenCalledWith("cs_students", true, "Semester over"));

    settings.get.mockResolvedValue(makeSettings({ community: { id: "c1", name: "cs_students", ownerId: "u-me", isClosed: true } }));
    await act(async () => client.invalidateQueries());
    await fireEvent.press(await screen.findByRole("button", { name: "Reopen community" }));
    await waitFor(() => expect(settings.setClosed).toHaveBeenCalledWith("cs_students", false, undefined));
  });

  it("transfers ownership after asking", async () => {
    await wrap();
    await fireEvent.changeText(await screen.findByLabelText("New owner's username"), "u/ada");
    await fireEvent.press(button("Transfer"));
    expect(jest.mocked(Alert.alert).mock.lastCall![0]).toBe("Give c/cs_students to u/ada?");
    await pressAlert("Transfer");
    await waitFor(() => expect(settings.transfer).toHaveBeenCalledWith("cs_students", "ada"));
  });

  it("deletes only once the name is typed, then leaves for the directory", async () => {
    await wrap();
    expect(await screen.findByRole("button", { name: "Delete community" })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Type cs_students to confirm"), "cs_students");
    await fireEvent.press(button("Delete community"));
    await waitFor(() => expect(settings.delete).toHaveBeenCalledWith("cs_students", "cs_students"));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/communities"));
  });

  it("explains when you don't moderate the community", async () => {
    settings.get.mockRejectedValue(new ApiRequestError("FORBIDDEN", "You don't moderate this community.", 403));
    await wrap();
    expect(await screen.findByText("You don't moderate this community")).toBeOnTheScreen();
  });
});

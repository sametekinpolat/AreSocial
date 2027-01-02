import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { COMMUNITY_CLOSURE, COMMUNITY_DELETION } from "@aresocial/shared/communities";
import type { CommunitySettingsResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import { COMMUNITY_SWATCHES } from "@aresocial/shared/design";
import { RULE_LIMITS } from "@aresocial/shared/validations/community";
import CommunitySettingsScreen from "@/app/(app)/community-settings/[name]";
import { directoryKeys } from "@/hooks/use-communities";
import { api } from "@/lib/api";
import { cacheMyCommunities } from "./my-communities";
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
        addFlair: jest.fn(),
        editFlair: jest.fn(),
        deleteFlair: jest.fn(),
        reorderFlairs: jest.fn(),
        setFlairRequired: jest.fn(),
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

  it("shows in the sheet why a rule or a flair wasn't saved, and keeps what was typed (#491)", async () => {
    settings.addRule.mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "No connection.", 429));
    settings.addFlair.mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "No connection.", 429));
    await wrap();
    for (const [add, field, save] of [
      ["Add", "Rule title", "Add rule"],
      ["Add a flair", "Flair name", "Add flair"],
    ] as const) {
      await fireEvent.press(await screen.findByRole("button", { name: add }));
      await fireEvent.changeText(screen.getByLabelText(field), "Cite");
      await fireEvent.press(button(save));
      expect(await screen.findAllByText("No connection.", { includeHiddenElements: true })).toHaveLength(1);
      expect(screen.getByLabelText(field)).toHaveProp("value", "Cite");
      await fireEvent.press(button("Cancel"));
      expect(screen.queryByText("No connection.", { includeHiddenElements: true })).toBeNull();
    }
  });

  it("counts a rule's title and description against the shared limits (#416)", async () => {
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: 'Edit "Be kind"' }));
    const { titleMax, descriptionMax } = RULE_LIMITS;
    expect(screen.getByLabelText("Rule title").props.maxLength).toBe(titleMax);
    expect(screen.getByLabelText("Rule description").props.maxLength).toBe(descriptionMax);
    expect(screen.getByText(`7/${titleMax}`)).toBeOnTheScreen();
    expect(screen.getByText(`11/${descriptionMax}`)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Rule description"), "No insults.\nNo threats.");
    expect(screen.getByText(`23/${descriptionMax}`)).toBeOnTheScreen();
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

  it("loads the current rules when an outdated order is refused (#381)", async () => {
    await wrap();
    await screen.findByText("No spam");
    const [kind, spam] = makeSettings().rules;
    settings.get.mockResolvedValue(
      makeSettings({ rules: [{ id: "r3", title: "No exam leaks", description: null, displayOrder: 0 }, { ...kind!, displayOrder: 1 }, { ...spam!, displayOrder: 2 }] })
    );
    settings.reorderRules.mockRejectedValueOnce(new ApiRequestError("CONFLICT", "The rules have changed. Check the list and try again.", 409));
    await fireEvent.press(button('Move "No spam" up'));
    expect(await screen.findByText("The rules have changed. Check the list and try again.")).toBeOnTheScreen();
    expect(await screen.findByText("No exam leaks")).toBeOnTheScreen();

    await waitFor(() => expect(button('Move "No spam" up')).toBeEnabled());
    await fireEvent.press(button('Move "No spam" up'));
    await waitFor(() => expect(settings.reorderRules).toHaveBeenLastCalledWith("cs_students", ["r3", "r2", "r1"]));
  });

  it("stops adding at the limit, and says so (#381)", async () => {
    const { perCommunityMax } = RULE_LIMITS;
    settings.get.mockResolvedValue(
      makeSettings({ rules: Array.from({ length: perCommunityMax }, (_, i) => ({ id: `r${i}`, title: `Rule ${i}`, description: null, displayOrder: i })) })
    );
    await wrap();
    expect(await screen.findByText(`Rules · ${perCommunityMax}/${perCommunityMax}`)).toBeOnTheScreen();
    expect(screen.getByText(/Delete one you no longer need to add another/)).toBeOnTheScreen();
    expect(button("Add")).toBeDisabled();
  });
});

describe("post flairs (#320)", () => {
  const FLAIRS: CommunitySettingsResponse["flairs"] = [
    { id: "f1", name: "Exam", colorHex: "#FF4A47", active: true, displayOrder: 0, postCount: 3 },
    { id: "f2", name: "Old", colorHex: null, active: false, displayOrder: 1, postCount: 0 },
  ];

  it("adds a flair with a preset colour, a preview, and refuses a half-typed hex", async () => {
    await wrap();
    expect(await screen.findByText("No flairs yet. Add the first one.")).toBeOnTheScreen();
    await fireEvent.press(button("Add a flair"));
    await fireEvent.changeText(screen.getByLabelText("Flair name"), " Question ");
    expect(screen.getByText("Question")).toBeOnTheScreen(); // the preview

    await fireEvent.changeText(screen.getByLabelText("Flair colour"), "#12");
    expect(screen.getByText("Use a colour like #47A0FF.")).toBeOnTheScreen();
    expect(button("Add flair")).toBeDisabled();

    await fireEvent.press(screen.getByRole("radio", { name: COMMUNITY_SWATCHES[2] }));
    expect(screen.getByLabelText("Flair colour").props.value).toBe(COMMUNITY_SWATCHES[2]);
    await fireEvent.press(button("Add flair"));
    await waitFor(() => expect(settings.addFlair).toHaveBeenCalledWith("cs_students", { name: "Question", colorHex: COMMUNITY_SWATCHES[2] }));
  });

  it("edits, moves, retires and brings back flairs, and deletes only unused ones", async () => {
    settings.get.mockResolvedValue(makeSettings({ flairs: FLAIRS }));
    await wrap();
    expect(await screen.findByText("3 posts")).toBeOnTheScreen();
    expect(screen.getByText("0 posts · retired")).toBeOnTheScreen();
    expect(screen.getByText("Flairs · 2/20")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: 'Delete "Exam"' })).toBeNull();

    await fireEvent.press(button('Edit "Exam"'));
    expect(screen.getByLabelText("Flair name").props.value).toBe("Exam");
    await fireEvent.press(screen.getByRole("radio", { name: "Community colour" }));
    await fireEvent.press(button("Save flair"));
    await waitFor(() => expect(settings.editFlair).toHaveBeenCalledWith("cs_students", "f1", { name: "Exam", colorHex: null }));

    await fireEvent.press(button('Move "Old" up'));
    await waitFor(() => expect(settings.reorderFlairs).toHaveBeenCalledWith("cs_students", ["f2", "f1"]));
    await fireEvent.press(button('Retire "Exam"'));
    await waitFor(() => expect(settings.editFlair).toHaveBeenCalledWith("cs_students", "f1", { active: false }));
    await fireEvent.press(button('Bring back "Old"'));
    await waitFor(() => expect(settings.editFlair).toHaveBeenCalledWith("cs_students", "f2", { active: true }));

    await fireEvent.press(button('Delete "Old"'));
    await pressAlert("Delete");
    await waitFor(() => expect(settings.deleteFlair).toHaveBeenCalledWith("cs_students", "f2"));
  });

  it("makes a flair required, once there is an active one", async () => {
    await wrap();
    expect(await screen.findByLabelText("Require a flair on new posts")).toBeDisabled();

    settings.get.mockResolvedValue(makeSettings({ flairs: FLAIRS }));
    await screen.unmount();
    client = testQueryClient();
    await wrap();
    await fireEvent(await screen.findByLabelText("Require a flair on new posts"), "valueChange", true);
    await waitFor(() => expect(settings.setFlairRequired).toHaveBeenCalledWith("cs_students", true));
  });
});

describe("moderator team", () => {
  it("marks only someone whose account is being deleted (#409)", async () => {
    const [me, ada] = makeSettings().moderators;
    // An older server doesn't send the field.
    settings.get.mockResolvedValue(makeSettings({ moderators: [me, { ...ada, isLeaving: true }, { ...ada, userId: "u-bo", username: "bo" }] }));
    await wrap();
    expect(await screen.findByText("u/bo")).toBeOnTheScreen();
    expect(screen.getAllByText("Account being deleted")).toHaveLength(1);
    expect(button("Remove u/ada")).toBeOnTheScreen();
  });

  it("sends only the permission that changed (#367), and removes a moderator", async () => {
    await wrap();
    await fireEvent(await screen.findByLabelText("Members permission for u/ada"), "valueChange", true);
    await waitFor(() =>
      expect(settings.setPermissions).toHaveBeenCalledWith("cs_students", "u-ada", { canRestrictUsers: true })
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

  const closed = { id: "c1", name: "cs_students", ownerId: "u-ada", isClosed: true };
  const GLOBAL = { ...OWNER, isGlobalModerator: true, isCommunityOwner: false };

  it("shows the owner why AreSocial closed it instead of the button (#408)", async () => {
    settings.get.mockResolvedValue(
      makeSettings({
        community: { ...closed, closedByPlatform: true, platformCloseReason: "Harassment" },
        permissions: { ...OWNER, canReopen: false },
      })
    );
    await wrap();
    expect(await screen.findByText(`${COMMUNITY_CLOSURE.byPlatform} Reason: Harassment`)).toBeOnTheScreen();
    expect(screen.getByText("Closed by AreSocial")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Reopen community" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Close for AreSocial" })).toBeNull();
    expect(button("Delete community")).toBeOnTheScreen();
  });

  it("asks a global moderator for a reason, also on a community its owner closed (#408)", async () => {
    settings.get.mockResolvedValue(makeSettings({ community: { ...closed, closedByPlatform: false }, permissions: { ...GLOBAL, canReopen: true } }));
    await wrap();
    expect(await screen.findByRole("button", { name: "Reopen community" })).toBeOnTheScreen();
    expect(button("Close for AreSocial")).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText(COMMUNITY_CLOSURE.reasonLabel), "Harassment");
    await fireEvent.press(button("Close for AreSocial"));
    expect(jest.mocked(Alert.alert).mock.lastCall![1]).toBe(COMMUNITY_CLOSURE.effect);
    await pressAlert("Close");
    await waitFor(() => expect(settings.setClosed).toHaveBeenCalledWith("cs_students", true, "Harassment"));
  });

  it("reloads the lists of communities after closing, not after a rule change (#426)", async () => {
    const lists = [directoryKeys.list("popular"), directoryKeys.joined];
    for (const key of lists) client.setQueryData(key, { pages: [], pageParams: [] });
    const loadMine = cacheMyCommunities(client);
    const outdated = () => lists.map((key) => client.getQueryState(key)?.isInvalidated);
    await wrap();
    await fireEvent.press(await screen.findByRole("button", { name: 'Delete "Be kind"' }));
    await pressAlert("Delete");
    await waitFor(() => expect(settings.deleteRule).toHaveBeenCalled());
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(outdated()).toEqual([false, false]);
    expect(loadMine).not.toHaveBeenCalled();

    await fireEvent.press(button("Close community"));
    await pressAlert("Close");
    await waitFor(() => expect(outdated()).toEqual([true, true]));
    expect(loadMine).toHaveBeenCalledTimes(1);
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
    // The same words as the web (#399).
    expect(screen.getByText(`${COMMUNITY_DELETION.effect} ${COMMUNITY_DELETION.undo}`)).toBeOnTheScreen();
    expect(screen.getByText(COMMUNITY_DELETION.alternative)).toBeOnTheScreen();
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

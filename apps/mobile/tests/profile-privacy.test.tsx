import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { ApiRequestError } from "@aresocial/shared/client";
import { ProfileVisibilityCard } from "@/components/settings/profile-visibility-card";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: { me: { profilePrivacy: { get: jest.fn(), set: jest.fn() } } },
}));
jest.mock("@/providers/session", () => ({
  useSession: () => ({ status: "signed-in", user: { id: "me", username: "ada" }, reload: jest.fn() }),
}));

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);
const ALL_OFF = { hidePosts: false, hideComments: false, hideCommunities: false };

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
});

describe("Profile visibility (#317)", () => {
  it("shows the three switches, off by default, and saves the one you turn on", async () => {
    jest.mocked(api.me.profilePrivacy.get).mockResolvedValue(ALL_OFF);
    jest.mocked(api.me.profilePrivacy.set).mockResolvedValue({ ...ALL_OFF, hideComments: true });
    await wrap(<ProfileVisibilityCard />);

    for (const name of ["Hide my posts", "Hide my comments", "Hide the communities I'm in"]) {
      expect(await screen.findByRole("switch", { name })).toHaveProp("value", false);
    }
    // The settings text says the content itself stays visible.
    expect(screen.getByText(/Your posts stay visible in their communities/)).toBeOnTheScreen();

    await fireEvent(screen.getByRole("switch", { name: "Hide my comments" }), "valueChange", true);
    expect(api.me.profilePrivacy.set).toHaveBeenCalledWith({ hideComments: true });
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByRole("switch", { name: "Hide my comments" })).toHaveProp("value", true);
  });

  it("turns the switch back when saving fails", async () => {
    jest.mocked(api.me.profilePrivacy.get).mockResolvedValue(ALL_OFF);
    jest.mocked(api.me.profilePrivacy.set).mockRejectedValue(new ApiRequestError("INTERNAL", "Couldn't save the setting.", 500));
    await wrap(<ProfileVisibilityCard />);
    await fireEvent(await screen.findByRole("switch", { name: "Hide my posts" }), "valueChange", true);
    expect(await screen.findByText("Couldn't save the setting.")).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByRole("switch", { name: "Hide my posts" })).toHaveProp("value", false));
  });
});

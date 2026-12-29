import { fireEvent, render, screen } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { AccountDrawer } from "@/components/layout/account-drawer";
import { SidebarContent } from "@/components/layout/sidebar";
import { TabBar } from "@/components/layout/tab-bar";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { push: jest.fn(), navigate: jest.fn() }, usePathname: () => mockPathname, useSegments: () => [] }));
let mockPathname = "/";
jest.mock("@/lib/api", () => ({
  api: { me: { communities: jest.fn(), notifications: { unread: jest.fn() } }, users: { get: jest.fn() } },
}));
let mockStatus = "signed-out";
const mockSignOut = jest.fn();
const mockUser: { id: string; username: string; name: string; image: null; isGlobalModerator?: boolean } = { id: "u1", username: "ada", name: "Ada Lovelace", image: null };
jest.mock("@/providers/session", () => ({
  useSession: () => ({ status: mockStatus, user: mockStatus === "signed-in" ? mockUser : null, signOut: mockSignOut }),
}));
const mockSetTheme = jest.fn();
jest.mock("@/hooks/use-settings", () => ({ useSetTheme: () => ({ mutate: mockSetTheme }) }));
const communities = jest.mocked(api.me.communities);

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);

const routes = ["index", "communities", "notifications", "profile"].map((name) => ({ key: `${name}-key`, name }));

async function renderTabBar(index = 0) {
  const emitter = { emit: jest.fn(() => ({ defaultPrevented: false })) };
  const navigateToTab = jest.fn();
  await wrap(
    <TabBar
      state={{ index, routes }}
      descriptors={{} as never}
      emitter={emitter as never}
      navigateToTab={navigateToTab}
      insets={{ top: 0, right: 0, bottom: 34, left: 0 }}
    />,
  );
  return { emitter, navigateToTab };
}

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  mockStatus = "signed-out";
  mockPathname = "/";
});

describe("Mod tools in the account drawer (#464)", () => {
  afterEach(() => {
    delete mockUser.isGlobalModerator;
  });

  it("opens the site-wide reports, for global moderators only", async () => {
    mockStatus = "signed-in";
    const onClose = jest.fn();
    const { unmount } = await wrap(<AccountDrawer open onClose={onClose} />);
    expect(screen.getByRole("button", { name: "Saved" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mod tools" })).toBeNull();
    await unmount();

    mockUser.isGlobalModerator = true;
    await wrap(<AccountDrawer open onClose={onClose} />);
    await fireEvent.press(screen.getByRole("button", { name: "Mod tools" }));
    expect(onClose).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith("/moderation");
  });
});

describe("bottom tab bar", () => {
  it("shows members the web's tabs around the create button, with your avatar last", async () => {
    mockStatus = "signed-in";
    jest.mocked(api.me.notifications.unread).mockResolvedValue({ unread: 0 });
    await renderTabBar(0);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual(["Home", "Communities", "Notifications", "Your account"]);
    expect(screen.getByText("Alerts")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Home", selected: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create a post" })).toBeTruthy();
  });

  it("switches tabs, but not to the one already open", async () => {
    const { navigateToTab } = await renderTabBar(0);
    await fireEvent.press(screen.getByRole("tab", { name: "Communities" }));
    expect(navigateToTab).toHaveBeenCalledWith("communities-key");
    await fireEvent.press(screen.getByRole("tab", { name: "Home" }));
    expect(navigateToTab).toHaveBeenCalledTimes(1);
  });

  it("gives guests Home, Communities and Log in, with no Notifications and no unread count (#305)", async () => {
    await renderTabBar();
    expect(screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel)).toEqual(["Home", "Communities", "Log in"]);
    expect(api.me.notifications.unread).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("tab", { name: "Log in" }));
    expect(router.push).toHaveBeenCalledWith("/login");
  });

  it("shows the unread count on Alerts for members (#163)", async () => {
    mockStatus = "signed-in";
    jest.mocked(api.me.notifications.unread).mockResolvedValue({ unread: 3 });
    await renderTabBar();
    expect(await screen.findByRole("tab", { name: "Notifications, 3 unread" })).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("sends guests to log in from the create button", async () => {
    await renderTabBar();
    await fireEvent.press(screen.getByRole("button", { name: "Create a post" }));
    expect(router.push).toHaveBeenCalledWith("/login");
  });
});

describe("account drawer (#305)", () => {
  beforeEach(() => {
    mockStatus = "signed-in";
    jest.mocked(api.me.notifications.unread).mockResolvedValue({ unread: 0 });
    jest.mocked(api.users.get).mockResolvedValue({
      badges: [{ id: "b1", name: "Faculty", description: "Verified staff", icon: "landmark", color: "iris", category: "UNIVERSITY_STAFF" }],
    } as never);
  });

  async function openDrawer(index = 0) {
    const tabs = await renderTabBar(index);
    await fireEvent.press(screen.getByRole("tab", { name: "Your account" }));
    return tabs;
  }

  it("opens from the avatar tab instead of switching tabs", async () => {
    const { navigateToTab } = await openDrawer();
    expect(navigateToTab).not.toHaveBeenCalled();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("u/ada")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Faculty: Verified staff" })).toBeTruthy();
  });

  it("lists the account options in order, with the policies and no Delete account", async () => {
    await openDrawer();
    for (const label of ["Saved", "Settings", "Blocked people", "Sign out", "About", "Terms", "Privacy", "FAQ"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.queryByText("Delete account")).toBeNull();
    await fireEvent.press(screen.getByText("Saved"));
    expect(router.navigate).toHaveBeenCalledWith("/saved");
  });

  it("opens your profile from the header", async () => {
    await openDrawer();
    await fireEvent.press(screen.getByRole("link", { name: "Ada Lovelace, view your profile" }));
    expect(router.navigate).toHaveBeenCalledWith("/profile");
  });

  it("saves the theme to the account", async () => {
    await openDrawer();
    await fireEvent.press(screen.getByRole("tab", { name: "Dark" }));
    expect(mockSetTheme).toHaveBeenCalledWith("dark", expect.anything());
  });

  it("signs out", async () => {
    await openDrawer();
    await fireEvent.press(screen.getByText("Sign out"));
    expect(mockSignOut).toHaveBeenCalled();
  });
});

describe("sidebar", () => {
  it("lists the feeds and, for members, their communities", async () => {
    mockStatus = "signed-in";
    communities.mockResolvedValue([
      { id: "1", name: "chess" },
      { id: "2", name: "robotics" },
    ]);
    const onNavigate = jest.fn();
    await wrap(<SidebarContent onNavigate={onNavigate} />);
    expect(screen.getByText("Feeds")).toBeTruthy();
    expect(await screen.findByText("c/robotics")).toBeTruthy();
    await fireEvent.press(screen.getByText("c/chess"));
    expect(onNavigate).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith({ pathname: "/communities/[name]", params: { name: "chess" } });
  });

  it("marks only the community you're in (#485)", async () => {
    mockStatus = "signed-in";
    mockPathname = "/communities/math_club";
    communities.mockResolvedValue([
      { id: "1", name: "math" },
      { id: "2", name: "math_club" },
    ]);
    await wrap(<SidebarContent onNavigate={jest.fn()} />);
    expect(await screen.findByRole("link", { name: /c\/math_club$/, selected: true })).toBeTruthy();
    expect(screen.getByRole("link", { name: /c\/math$/, selected: false })).toBeTruthy();
  });

  it("asks nothing of the API for guests, and shows them no Notifications or Profile (#305)", async () => {
    await wrap(<SidebarContent onNavigate={jest.fn()} />);
    expect(screen.queryByText("Notifications")).toBeNull();
    expect(screen.queryByText("Profile")).toBeNull();
    expect(screen.getByText("Create post")).toBeTruthy();
    expect(screen.queryByText("My communities")).toBeNull();
    expect(communities).not.toHaveBeenCalled();
  });
});

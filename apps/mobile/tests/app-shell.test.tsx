import { fireEvent, render, screen } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { SidebarContent } from "@/components/layout/sidebar";
import { TabBar } from "@/components/layout/tab-bar";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { push: jest.fn(), navigate: jest.fn() }, usePathname: () => "/" }));
jest.mock("@/lib/api", () => ({ api: { me: { communities: jest.fn(), notifications: { unread: jest.fn() } } } }));
let mockStatus = "signed-out";
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: mockStatus }) }));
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
});

describe("bottom tab bar", () => {
  it("shows the web's tabs around the create button, with the current one selected", async () => {
    await renderTabBar(0);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual(["Home", "Communities", "Notifications", "Profile"]);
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

  it("asks guests for no unread count", async () => {
    await renderTabBar();
    expect(api.me.notifications.unread).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { name: "Notifications" })).toBeTruthy();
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

  it("asks nothing of the API for guests", async () => {
    await wrap(<SidebarContent onNavigate={jest.fn()} />);
    expect(screen.getByText("Create post")).toBeTruthy();
    expect(screen.queryByText("My communities")).toBeNull();
    expect(communities).not.toHaveBeenCalled();
  });
});

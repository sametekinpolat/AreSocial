import { render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import OpenLinkScreen from "@/app/(app)/open-link";
import { openLink } from "@/lib/links";
import { TestProviders, testQueryClient } from "./providers";

const mockParams: { url?: string } = {};
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}));
jest.mock("@/lib/links", () => ({
  ...jest.requireActual("@/lib/links"),
  openLink: jest.fn(async () => {}),
}));

const open = (url?: string) => {
  mockParams.url = url;
  return render(
    <TestProviders client={testQueryClient()}>
      <OpenLinkScreen />
    </TestProviders>
  );
};

beforeEach(() => jest.clearAllMocks());

describe("open-link (#272)", () => {
  it("opens a website link in the in-app browser, then goes back", async () => {
    await open("https://staging.aresocial.example/security/not-me?token=t");
    await waitFor(() => expect(openLink).toHaveBeenCalledWith("https://staging.aresocial.example/security/not-me?token=t", expect.anything()));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it("refuses anything that isn't a web address", async () => {
    await open("javascript:alert(1)");
    expect(screen.getByText("That link can't be opened")).toBeOnTheScreen();
    expect(openLink).not.toHaveBeenCalled();
  });
});

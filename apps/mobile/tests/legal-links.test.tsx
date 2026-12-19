import { fireEvent, render, screen } from "@testing-library/react-native";
import { LegalLinks } from "@/components/auth/legal-links";
import { openLink } from "@/lib/links";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("@/lib/links", () => ({
  openLink: jest.fn(async () => {}),
  siteUrl: (path: string) => `https://site.test${path}`,
}));

describe("LegalLinks (#307)", () => {
  it("lists About, FAQ, Terms and Privacy and opens the web page in the in-app browser", async () => {
    await render(
      <TestProviders client={testQueryClient()}>
        <LegalLinks />
      </TestProviders>
    );
    expect(screen.getAllByRole("link").map((link) => link.props.children)).toEqual(["About", "FAQ", "Terms", "Privacy"]);

    fireEvent.press(screen.getByRole("link", { name: "Terms" }));
    expect(openLink).toHaveBeenCalledWith("https://site.test/terms", expect.anything());
  });
});

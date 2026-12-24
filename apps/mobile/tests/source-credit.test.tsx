import { fireEvent, render, screen } from "@testing-library/react-native";
import { SourceCredit } from "@/components/layout/source-credit";
import { openLink } from "@/lib/links";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("@/lib/links", () => ({ openLink: jest.fn(async () => {}) }));

describe("SourceCredit", () => {
  it("names the author and opens the repository and the licence", async () => {
    await render(
      <TestProviders client={testQueryClient()}>
        <SourceCredit />
      </TestProviders>
    );
    expect(screen.getByText(/AreSocial © 2026 Samet Ekin Polat/)).toBeTruthy();

    fireEvent.press(screen.getByRole("link", { name: "Source code" }));
    expect(openLink).toHaveBeenLastCalledWith("https://github.com/sametekinpolat/AreSocial", expect.anything());
    fireEvent.press(screen.getByRole("link", { name: "AGPL-3.0 licence" }));
    expect(openLink).toHaveBeenLastCalledWith("https://www.gnu.org/licenses/agpl-3.0.html", expect.anything());
  });
});

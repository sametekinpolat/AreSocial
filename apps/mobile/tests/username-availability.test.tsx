import { act, renderHook, waitFor } from "@testing-library/react-native";
import { api } from "@/lib/api";
import { useUsernameAvailability } from "@/hooks/use-username-availability";

jest.mock("@/lib/api", () => ({ api: { auth: { usernameAvailable: jest.fn() } } }));
const check = api.auth.usernameAvailable as jest.Mock;

describe("useUsernameAvailability", () => {
  beforeEach(() => check.mockReset());

  it("checks the rules locally and never asks the server about a name that breaks them", async () => {
    const { result } = await renderHook(() => useUsernameAvailability("no spaces", 0));
    expect(result.current.status).toBe("invalid");
    await new Promise((r) => setTimeout(r, 10));
    expect(check).not.toHaveBeenCalled();
  });

  it("asks the server about a valid name", async () => {
    // The answer waits for the test, so "checking" can't be skipped on a slow machine.
    let answer!: (value: { status: "taken"; username: string }) => void;
    check.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { result } = await renderHook(() => useUsernameAvailability("ada", 0));
    expect(result.current.status).toBe("checking");
    await waitFor(() => expect(check).toHaveBeenCalledWith("ada"));
    await act(async () => answer({ status: "taken", username: "ada" }));
    await waitFor(() => expect(result.current.status).toBe("taken"));
  });

  it("lets the server decide on submit when it can't be reached", async () => {
    check.mockRejectedValue(new Error("offline"));
    const { result } = await renderHook(() => useUsernameAvailability("ada", 0));
    await waitFor(() => expect(result.current.status).toBe("unknown"));
  });
});

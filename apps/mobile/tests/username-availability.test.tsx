import { renderHook, waitFor } from "@testing-library/react-native";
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
    check.mockResolvedValue({ status: "taken", username: "ada" });
    const { result } = await renderHook(() => useUsernameAvailability("ada", 0));
    expect(result.current.status).toBe("checking");
    await waitFor(() => expect(result.current.status).toBe("taken"));
    expect(check).toHaveBeenCalledWith("ada");
  });

  it("lets the server decide on submit when it can't be reached", async () => {
    check.mockRejectedValue(new Error("offline"));
    const { result } = await renderHook(() => useUsernameAvailability("ada", 0));
    await waitFor(() => expect(result.current.status).toBe("unknown"));
  });
});

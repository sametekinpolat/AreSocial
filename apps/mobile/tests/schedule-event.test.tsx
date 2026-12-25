import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { ApiRequestError } from "@aresocial/shared/client";
import ScheduleEventScreen from "@/app/(app)/schedule-event";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";

/** Scheduling an event again after its answer got lost (#369). */

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ name: "study" }),
  Stack: { Screen: () => null },
}));
jest.mock("@/lib/api", () => ({ api: { events: { rsvp: jest.fn() }, communities: { createEvent: jest.fn() } } }));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in", user: { id: "me" } }) }));
const createEvent = jest.mocked(api.communities.createEvent);
const schedule = () => fireEvent.press(screen.getByRole("button", { name: "Schedule event" }));

beforeEach(() => jest.clearAllMocks());

const openForm = async () => {
  await render(
    <TestProviders client={testQueryClient()}>
      <ScheduleEventScreen />
    </TestProviders>
  );
  await fireEvent.changeText(screen.getByLabelText("Title"), "Film night");
};

it("tries again with the same key, then opens the event", async () => {
  createEvent.mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "No connection.", 429)).mockResolvedValueOnce({ eventId: "e1", postId: "p1" });
  await openForm();
  await schedule();
  await screen.findByText("No connection.");
  await schedule();
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith({ pathname: "/posts/[id]", params: { id: "p1" } }));
  expect(createEvent.mock.calls[1]).toEqual(createEvent.mock.calls[0]);
  expect(createEvent.mock.calls[0]![1]).toMatchObject({ clientKey: expect.any(String) });
});

it("says when the event exists without the latest changes, and links to it", async () => {
  createEvent.mockResolvedValue({ eventId: "e1", postId: "p1", draftChanged: true });
  await openForm();
  await schedule();
  expect(await screen.findByText(/This event was already created, without your latest changes\./)).toBeOnTheScreen();
  expect(router.replace).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Title").props.value).toBe("Film night");
  await fireEvent.press(screen.getByRole("button", { name: "View the event" }));
  expect(JSON.stringify([...jest.mocked(router.push).mock.calls, ...jest.mocked(router.replace).mock.calls])).toContain("p1");
});

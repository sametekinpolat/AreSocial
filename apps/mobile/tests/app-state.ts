import { act, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

/** The app's state and the clock, under a test's control (#376). */
let listeners = new Set<(state: AppStateStatus) => void>();
let skipped = 0;
const realNow = Date.now;

/** In front, at the real time. Call it in `beforeEach`. */
export function resetAppState() {
  listeners = new Set();
  skipped = 0;
  AppState.currentState = "active";
  jest.spyOn(Date, "now").mockImplementation(() => realNow() + skipped);
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    listeners.add(change);
    return { remove: () => void listeners.delete(change) } as ReturnType<typeof AppState.addEventListener>;
  });
}

export const setAppState = (state: AppStateStatus) =>
  act(async () => {
    AppState.currentState = state;
    for (const listener of [...listeners]) listener(state);
  });

/** Leaves the app for `ms` and comes back. */
export async function awayFor(ms: number) {
  await setAppState("background");
  skipped += ms;
  await setAppState("active");
}

/** The pull-to-refresh control of the list or scroll view on screen; undefined when it can't be pulled. */
export const pullControl = () =>
  (screen.container.queryAll((node) => !!node.props.refreshControl)[0]?.props.refreshControl as
    | React.ReactElement<{ refreshing: boolean; onRefresh: () => void }>
    | undefined)?.props;

export const pull = () => act(async () => pullControl()!.onRefresh());

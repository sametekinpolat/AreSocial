import { act, render, screen, waitFor } from "@testing-library/react-native";
import type { MySettingsResponse, SignInProvider } from "@aresocial/shared/api";
import type { AppConfig } from "@aresocial/shared/university";
import { DEFAULT_UPLOAD_SWITCHES } from "@aresocial/shared/upload-switches";
import Login from "@/app/(auth)/login";
import { SignInMethodsCard } from "@/components/settings/sign-in-methods-card";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { TestProviders, testQueryClient } from "./providers";

/** GitHub and Microsoft sign-in in the app (#165): the note on the login screen, and the list in Settings. */

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({}),
  useNavigation: () => ({ getParent: () => undefined }),
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/links", () => ({ openLink: jest.fn(), siteUrl: (path: string) => path }));
jest.mock("@/lib/api", () => ({ api: { config: jest.fn() } }));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));

const github = { id: "github", label: "GitHub" };
const microsoft = { id: "microsoft-entra-id", label: "Microsoft" };
const config = (signInProviders?: SignInProvider[]): AppConfig => ({
  universityEmailDomains: [],
  staffEmailDomains: [],
  uploads: DEFAULT_UPLOAD_SWITCHES,
  ...(signInProviders && { signInProviders }),
});
const note = /on the website only for now/;

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue({ signIn: jest.fn(), notice: null, secondStepEnded: null } as unknown as ReturnType<typeof useSession>);
});

/** Renders `ui` and waits until the config request has settled. */
async function show(ui: React.ReactElement, answer: () => Promise<AppConfig>) {
  jest.mocked(api.config).mockImplementation(answer);
  const client = testQueryClient();
  await render(<TestProviders client={client}>{ui}</TestProviders>);
  await waitFor(() => expect(client.isFetching()).toBe(0));
  // The query tells the screen a tick later.
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));
  expect(api.config).toHaveBeenCalled();
}

describe("the login screen", () => {
  it.each([
    [[github], "GitHub sign-in works on the website only for now. Log in here with your email and password."],
    [[github, microsoft], "GitHub and Microsoft sign-in work on the website only for now. Log in here with your email and password."],
    [[github, microsoft, { id: "new", label: "New" }], "GitHub, Microsoft and New sign-in work on the website only for now. Log in here with your email and password."],
  ])("names the website's providers", async (providers, text) => {
    await show(<Login />, async () => config(providers));
    expect(await screen.findByText(text)).toBeTruthy();
  });

  it.each([
    ["there are none", async () => config([])],
    ["the server is older", async () => config()],
    ["the config can't be loaded", async () => Promise.reject(new Error("offline"))],
  ])("says nothing when %s", async (_, answer) => {
    await show(<Login />, answer);
    expect(screen.queryByText(note)).toBeNull();
  });

  it("adds the note below the form and the sign-up link, once the config arrives", async () => {
    let arrive = (_: AppConfig) => {};
    jest.mocked(api.config).mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    await render(
      <TestProviders client={testQueryClient()}>
        <Login />
      </TestProviders>
    );
    expect(screen.queryByText(note)).toBeNull();
    await act(async () => arrive(config([github])));
    await screen.findByText(note);

    const order = JSON.stringify(screen.toJSON());
    const at = (text: string) => order.indexOf(text);
    expect(at("Create an account")).toBeGreaterThan(at("Forgot your password?"));
    expect(at("on the website only")).toBeGreaterThan(at("Create an account"));
  });
});

describe("Settings → Sign-in methods", () => {
  const card = (settings: Partial<MySettingsResponse>) => <SignInMethodsCard settings={{ hasPassword: true, ...settings } as MySettingsResponse} />;
  const onWebsite = "Connect or disconnect accounts on the website for now.";

  it("lists the password and the linked accounts, by the server's names", async () => {
    await show(card({ linkedProviders: [github, { id: "new", label: "New" }] }), async () => config([]));
    expect(screen.getByText("Ways you can sign in to this account. Keep more than one, in case you lose access to one.")).toBeTruthy();
    for (const name of ["Email & password", "GitHub", "New", onWebsite]) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getAllByText("Connected")).toHaveLength(3);
  });

  it("leaves out the password of an account without one", async () => {
    await show(card({ hasPassword: false, linkedProviders: [microsoft] }), async () => config([microsoft]));
    expect(screen.getByText("Microsoft")).toBeTruthy();
    expect(screen.queryByText("Email & password")).toBeNull();
  });

  it("mentions the website only when there is something to connect", async () => {
    await show(card({ linkedProviders: [] }), async () => config([github]));
    expect(await screen.findByText(onWebsite)).toBeTruthy();
    expect(screen.queryByText("GitHub")).toBeNull();
    await screen.unmount();

    await show(card({ linkedProviders: [] }), async () => config([]));
    expect(screen.getByText("Email & password")).toBeTruthy();
    expect(screen.queryByText(onWebsite)).toBeNull();
  });

  it("stays away when the server doesn't say what is linked", async () => {
    await show(card({}), async () => config([github]));
    expect(screen.queryByText("Sign-in methods")).toBeNull();
  });
});

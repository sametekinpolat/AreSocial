import { useCallback, useEffect } from "react";
import { router, usePathname, useSegments, type Href } from "expo-router";
import { Bell, Compass, Home, User, type LucideIcon } from "lucide-react-native";
import { useSession } from "@/providers/session";

/**
 * The app's main destinations, in the web AppShell's order: the sidebar
 * lists them under "Feeds" and the bottom bar shows them as tabs, with the
 * create button in the middle. `tab` is the route name in `(app)/(tabs)`.
 */
export type NavItem = {
  tab: "index" | "communities" | "notifications" | "profile";
  icon: LucideIcon;
  label: string;
  /** Shorter label for the bottom bar. */
  short: string;
  /** Hidden from guests (#305): no Notifications or Profile entry for them. */
  membersOnly?: boolean;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { tab: "index", icon: Home, label: "Home", short: "Home" },
  {
    tab: "communities",
    icon: Compass,
    label: "Communities",
    short: "Communities",
  },
  { tab: "notifications", icon: Bell, label: "Notifications", short: "Alerts", membersOnly: true },
  { tab: "profile", icon: User, label: "Profile", short: "Profile", membersOnly: true },
];

/** The destinations this person can see: guests get Home and Communities. */
export function useNavItems(): readonly NavItem[] {
  const { status } = useSession();
  return status === "signed-in" ? NAV_ITEMS : NAV_ITEMS.filter((item) => !item.membersOnly);
}

export const TAB_HREF = {
  index: "/",
  communities: "/communities",
  notifications: "/notifications",
  profile: "/profile",
} as const satisfies Record<NavItem["tab"], string>;

/** The composer a guest asked for, while they log in. */
let afterSignIn: Href | null = null;

/**
 * The global "Create post" action (sidebar button and the raised tab).
 * It opens the composer (#180), with the community already picked on its
 * page. Guests log in first, and the composer opens after that (#485).
 */
export function useCreatePost() {
  const { status } = useSession();
  const pathname = usePathname();
  return useCallback(() => {
    const community = /^\/communities\/([^/]+)$/.exec(pathname)?.[1];
    const composer: Href = community ? { pathname: "/compose", params: { community: decodeURIComponent(community) } } : "/compose";
    if (status === "signed-in") return router.push(composer);
    afterSignIn = composer;
    router.push("/login");
  }, [status, pathname]);
}

/**
 * Opens the composer a guest asked for once they're signed in (#485).
 * Leaving the sign-in screens without logging in forgets it.
 */
export function useComposerAfterSignIn() {
  const { status } = useSession();
  const [group] = useSegments();
  useEffect(() => {
    if (group === "(auth)" && status !== "signed-in") return;
    const composer = afterSignIn;
    afterSignIn = null;
    if (composer && status === "signed-in") router.push(composer);
  }, [status, group]);
}

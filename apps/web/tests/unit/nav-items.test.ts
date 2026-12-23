import { describe, expect, it } from "vitest";
import { buildNavItems } from "@/lib/nav-items";

describe("buildNavItems (#305)", () => {
  it("gives members the four destinations, ending with their profile", () => {
    const items = buildNavItems(4, { username: "ada" });
    expect(items.map((i) => i.label)).toEqual(["Home", "Communities", "Notifications", "Profile"]);
    expect(items[2]).toMatchObject({ href: "/notifications", badge: 4 });
    expect(items[3]).toMatchObject({ href: "/u/ada", account: true });
    expect(items[3].match("/u/ada/comments")).toBe(true);
    expect(items[3].match("/u/bob")).toBe(false);
  });

  it("gives guests no Notifications or Profile entry", () => {
    const items = buildNavItems(0, null);
    expect(items.map((i) => i.label)).toEqual(["Home", "Communities"]);
    expect(items.some((i) => i.account)).toBe(false);
  });

  it("matches Home only on the home page", () => {
    const [home] = buildNavItems(0, null);
    expect(home.match("/")).toBe(true);
    expect(home.match("/communities")).toBe(false);
  });
});

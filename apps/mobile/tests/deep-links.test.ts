import { appPathForLink, appPathForWebPath, rememberLinkTarget, takeLinkTarget } from "@/lib/deep-links";
import { redirectSystemPath } from "@/app/+native-intent";

const SITE = "https://staging.aresocial.example";

describe("deep links (#272)", () => {
  it.each([
    ["/", "/"],
    ["/communities", "/communities"],
    ["/communities/cs_students", "/communities/cs_students"],
    ["/communities/cs_students/comments/9a1c-post/engines-and-looms", "/posts/9a1c-post"],
    ["/communities/cs_students/moderation", "/moderation/cs_students"],
    // Site-wide reports (#464); the other global tools stay on the website.
    ["/moderation", "/moderation"],
    ["/communities/cs_students/settings", "/community-settings/cs_students"],
    ["/posts/9a1c-post", "/posts/9a1c-post"],
    ["/u/ada", "/u/ada"],
    ["/notifications", "/notifications"],
    ["/saved", "/saved"],
    ["/messages", "/messages"],
    ["/messages/0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f", "/messages/0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f"],
    ["/profile", "/profile"],
    ["/settings", "/settings"],
    ["/settings/privacy", "/settings?section=privacy"],
    ["/settings/account/delete", "/delete-account"],
    ["/login", "/login"],
  ])("maps %s to %s", (web, app) => {
    expect(appPathForWebPath(web)).toBe(app);
  });

  it("keeps the comment a post link asks for, and nothing else (#419)", () => {
    const id = "0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f";
    const post = "/communities/cs/comments/9a1c-post/engines";
    const opens = `/posts/9a1c-post?comment=${id}`;
    expect(appPathForWebPath(post, `?utm=x&comment=${id}`)).toBe(opens);
    expect(appPathForWebPath("/posts/9a1c-post", `?comment=${id}`)).toBe(opens);
    expect(appPathForLink(`${SITE}${post}?comment=${id}#top`)).toBe(opens);
    // Links from before #419.
    expect(appPathForLink(`${SITE}${post}#comment-${id}`)).toBe(opens);
    for (const bad of ["?comment=nope", "?comment=", "?comment=..%2Fsettings"]) expect(appPathForWebPath(post, bad)).toBe("/posts/9a1c-post");
    expect(appPathForLink(`${SITE}${post}#comments`)).toBe("/posts/9a1c-post");
  });

  it("keeps only the search page's own query", () => {
    expect(appPathForWebPath("/search", "?q=exam+tips&type=comments&utm_source=mail")).toBe("/search?q=exam+tips&type=comments");
    expect(appPathForWebPath("/search", "")).toBe("/search");
  });

  it("re-encodes names so a link can't add path parts", () => {
    expect(appPathForWebPath("/u/a%2Fb")).toBe("/u/a%2Fb");
  });

  it("has no screen for unknown paths", () => {
    for (const path of ["/moderation/evidence", "/moderation/badges", "/communities/a/b", "/settings/unknown", "/security/not-me", "/verify-email", "/api/v1/feed"]) {
      expect(appPathForWebPath(path)).toBeNull();
    }
  });

  it("opens email links on their own screens, keeping only the token", () => {
    expect(appPathForWebPath("/verify", "?token=a+b%2F&utm=x")).toBe("/verify?token=a%20b%2F");
    expect(appPathForWebPath("/reset-password", "?token=t1")).toBe("/reset-password?token=t1");
    expect(appPathForWebPath("/confirm-email", "?token=t2")).toBe("/confirm-email?token=t2");
    expect(appPathForWebPath("/verify-staff", "")).toBe("/verify-staff");
  });

  it("opens links without a screen in the in-app browser, untouched", () => {
    const link = `${SITE}/security/not-me?token=abc123`;
    expect(appPathForLink(link)).toBe(`/open-link?url=${encodeURIComponent(link)}`);
  });

  it("maps full https links and leaves app-scheme paths alone", () => {
    expect(appPathForLink(`${SITE}/u/ada?ref=share#top`)).toBe("/u/ada");
    expect(appPathForLink(SITE)).toBe("/");
    expect(appPathForLink("/posts/1")).toBe("/posts/1");
    expect(redirectSystemPath({ path: `${SITE}/communities/cs`, initial: true })).toBe("/communities/cs");
  });
});

describe("continuing a link after sign-in (#272)", () => {
  it("remembers the last link's screen for one visit", () => {
    rememberLinkTarget(appPathForLink("https://aresocial.test/settings/privacy"));
    expect(takeLinkTarget("/somewhere-else")).toBe(false);
    expect(takeLinkTarget("/settings")).toBe(true);
    expect(takeLinkTarget("/settings")).toBe(false);
  });
});

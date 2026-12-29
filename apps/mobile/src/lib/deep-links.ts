/**
 * Website links that open in the app (#272). Android and iOS hand the app
 * the whole https address; this turns it into the app's screen, like the
 * web's routes. Anything the app has no screen for opens the web page in the
 * in-app browser (`/open-link`). Paths match APP_LINK_PATHS on the web.
 *
 * Tokens in links (email links) are never logged or stored here.
 */

import { linkedCommentId } from "@aresocial/shared/validations/api";

/** Email links with a token that the app opens itself. */
const EMAIL_LINK_SCREENS = new Set(["verify", "reset-password", "confirm-email", "verify-staff"]);

const SETTINGS_SECTIONS = new Set(["profile", "preferences", "account", "privacy"]);

const seg = (value: string) => encodeURIComponent(decodeURIComponent(value));

/** A post's screen, with the comment the link asks for (#419): `?comment=`, or `#comment-` in links from before it. */
function postScreen(id: string, query: URLSearchParams, hash: string) {
  const comment = linkedCommentId(query.get("comment") ?? /^#comment-(.+)$/.exec(hash)?.[1]);
  return `/posts/${seg(id)}${comment ? `?comment=${comment}` : ""}`;
}

/** The app path for a website path, query and hash, or null when the app has no screen for it. */
export function appPathForWebPath(pathname: string, search = "", hash = ""): string | null {
  const parts = pathname.split("/").filter(Boolean);
  const [first, second, third, fourth] = parts;
  const query = new URLSearchParams(search);
  try {
    if (parts.length === 0) return "/";
    if (first === "communities") {
      if (!second) return "/communities";
      if (third === "comments" && fourth) return postScreen(fourth, query, hash);
      if (third === "moderation" && parts.length === 3) return `/moderation/${seg(second)}`;
      if (third === "settings" && parts.length === 3) return `/community-settings/${seg(second)}`;
      if (parts.length === 2) return `/communities/${seg(second)}`;
      return null;
    }
    // Site-wide reports (#464). The pages under it, like evidence, are only on the website.
    if (first === "moderation" && parts.length === 1) return "/moderation";
    if (first === "posts" && second && parts.length === 2) return postScreen(second, query, hash);
    if (first === "u" && second && parts.length === 2) return `/u/${seg(second)}`;
    // Direct messages (#341): the inbox and one conversation.
    if (first === "messages" && parts.length === 1) return "/messages";
    if (first === "messages" && second && second !== "new" && parts.length === 2) return `/messages/${seg(second)}`;
    if (first === "search" && parts.length === 1) {
      const kept = new URLSearchParams();
      for (const key of ["q", "type", "sort", "community"]) {
        const value = query.get(key);
        if (value) kept.set(key, value);
      }
      const qs = kept.toString();
      return qs ? `/search?${qs}` : "/search";
    }
    if (parts.length === 1 && (first === "notifications" || first === "saved" || first === "profile")) return `/${first}`;
    if (first === "settings") {
      if (parts.length === 1) return "/settings";
      if (second === "account" && third === "delete" && parts.length === 3) return "/delete-account";
      if (SETTINGS_SECTIONS.has(second) && parts.length === 2) return `/settings?section=${second}`;
      return null;
    }
    if (parts.length === 1 && (first === "login" || first === "register" || first === "forgot-password")) return `/${first}`;
    // Email links (#272): their own screens, which act only on a button press.
    if (parts.length === 1 && EMAIL_LINK_SCREENS.has(first)) {
      const token = query.get("token");
      return token ? `/${first}?token=${encodeURIComponent(token)}` : `/${first}`;
    }
  } catch {
    // A malformed %-escape: let the website handle it.
    return null;
  }
  return null;
}

/**
 * The app path for any link the system hands the app. `aresocial://…` links
 * are already app paths; https links are mapped, or opened in the in-app
 * browser when the app has no screen for them.
 */
export function appPathForLink(link: string): string {
  const web = /^https?:\/\/[^/?#]+([^?#]*)(\?[^#]*)?(#.*)?$/i.exec(link);
  if (!web) return link;
  const path = appPathForWebPath(web[1] || "/", web[2] ?? "", web[3] ?? "");
  return path ?? `/open-link?url=${encodeURIComponent(link)}`;
}

/**
 * The screen the last opened link asked for (#272). A screen that needs an
 * account opens sign-in for it once, and stays underneath the sign-in
 * modal, so the link continues there after logging in.
 */
let linkTarget: string | null = null;

export function rememberLinkTarget(path: string) {
  linkTarget = path.split("?")[0] || "/";
}

/** True once for the screen the last link opened; later visits don't open sign-in on their own. */
export function takeLinkTarget(pathname: string): boolean {
  if (linkTarget === null || linkTarget !== pathname) return false;
  linkTarget = null;
  return true;
}

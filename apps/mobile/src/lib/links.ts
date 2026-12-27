import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { RICH_TEXT_LIMITS } from "@aresocial/shared/rich-text/schema";
import { API_URL } from "@/lib/config";

/**
 * Only web links open, like the web's `isSafeHref`: `javascript:`, `data:`,
 * app schemes and the rest are shown as text. A plain check, because React
 * Native's URL class doesn't implement `protocol` everywhere.
 */
export function isWebLink(href: unknown): href is string {
  return typeof href === "string" && href.length <= RICH_TEXT_LIMITS.maxLinkLength && /^https?:\/\/[^\s/?#]+/i.test(href);
}

/** "https://www.example.com/a" → "example.com". */
export function hostOf(url: string) {
  const match = /^https?:\/\/(?:[^@/?#]*@)?([^:/?#]+)/i.exec(url);
  return match ? match[1].replace(/^www\./i, "") : url;
}

/** Opens a web link in the in-app browser, in the app's colours. */
export async function openLink(url: string, colors: { canvas: string; tint: string }) {
  if (!isWebLink(url)) return;
  await WebBrowser.openBrowserAsync(url, {
    toolbarColor: colors.canvas,
    controlsColor: colors.tint,
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  });
}

/** Opens a web link in the phone's own browser, or the app it belongs to (Drive, a store): the in-app one can't install an APK (#432). */
export async function openOutside(url: string) {
  if (isWebLink(url)) await Linking.openURL(url);
}

/**
 * The website's address for share links. For now the web app serves both
 * the site and the API, so it's the API address; production URLs come later.
 */
export function siteUrl(path: string) {
  return `${API_URL.replace(/\/+$/, "")}${path}`;
}

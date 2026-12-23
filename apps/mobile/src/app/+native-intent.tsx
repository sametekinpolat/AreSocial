import { appPathForLink, rememberLinkTarget } from "@/lib/deep-links";

/**
 * Every link the system opens the app with passes here first (#272): the
 * website's https links become the matching screen. The target is
 * remembered so a screen that needs an account can open sign-in and
 * continue after it.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const target = appPathForLink(path);
    rememberLinkTarget(target);
    return target;
  } catch {
    return "/";
  }
}

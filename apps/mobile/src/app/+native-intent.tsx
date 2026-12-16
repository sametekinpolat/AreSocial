import { appPathForLink } from "@/lib/deep-links";

/**
 * Every link the system opens the app with passes here first (#272): the
 * website's https links become the matching screen.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    return appPathForLink(path);
  } catch {
    return "/";
  }
}

import { unstable_isUnrecognizedActionError } from "next/navigation";
import { APP_UPDATED_MESSAGE, MISSING_SCRIPT_MESSAGE } from "@aresocial/shared/request-errors";

/**
 * A tab opened before a deploy (#460). It can call a server action the new
 * server doesn't know, or ask for a script file that is gone. Trying again
 * can't help then; only a reload does.
 */

/** The bundler's name for a script file that didn't load. */
const isMissingScript = (error: unknown) => error instanceof Error && error.name === "ChunkLoadError";

/** What to show next to a form or as a toast; null when the tab isn't outdated. */
export function outdatedTabMessage(error: unknown) {
  if (unstable_isUnrecognizedActionError(error)) return APP_UPDATED_MESSAGE;
  return isMissingScript(error) ? MISSING_SCRIPT_MESSAGE : null;
}

/** What an error page shows; null when the tab isn't outdated. */
export function outdatedTabPage(error: unknown) {
  if (unstable_isUnrecognizedActionError(error)) {
    return { title: "AreSocial was updated", description: "Reload the page to continue." };
  }
  return isMissingScript(error) ? { title: "This page needs a reload", description: MISSING_SCRIPT_MESSAGE } : null;
}

/** Whether a message asks for a reload, so the UI kit can offer the button with it. */
export const asksForReload = (message: unknown) => message === APP_UPDATED_MESSAGE || message === MISSING_SCRIPT_MESSAGE;

export const reloadPage = () => window.location.reload();

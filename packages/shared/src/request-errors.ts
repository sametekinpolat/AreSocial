/** What a person sees when a request fails, the same on the web and in the app (#370). */

/** The request never got an answer. */
export const NETWORK_MESSAGE = "Can't reach AreSocial. Check your connection and try again.";

/** An answer came back, but it couldn't be used. */
export const UNEXPECTED_MESSAGE = "Something went wrong. Please try again.";

/** The web page is older than the server, so trying again can't work (#460). */
export const APP_UPDATED_MESSAGE = "AreSocial was updated. Copy your text and reload the page.";

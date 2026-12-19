/**
 * Tabs of one browser tell each other that the sign-up link signed in (#306):
 * the /verify tab posts, the waiting "check your email" tab listens and moves
 * on at once instead of waiting for its next check. Carries no data.
 */
const CHANNEL = "aresocial-verification";
const SIGNED_IN = "signed-in";

/** Tells other tabs that this browser just signed in from the sign-up link. */
export function announceVerifiedSignIn() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(SIGNED_IN);
  channel.close();
}

/** Calls `onSignedIn` when another tab announces it. Returns the cleanup. */
export function onVerifiedSignIn(onSignedIn: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent) => {
    if (event.data === SIGNED_IN) onSignedIn();
  };
  return () => channel.close();
}

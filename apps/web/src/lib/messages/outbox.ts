import type { DirectMessage } from "@aresocial/shared/api";
import { newClientKey } from "@aresocial/shared/client-key";

/**
 * Messages on their way, by the other person's id (#383). They live outside
 * the conversation's component, so they outlast its move from `/messages/new`
 * to its own address, and leaving the chat. One is sent at a time per person,
 * so they arrive in the order they were written. A reload drops them.
 */

/** `clientKey` stays the same on every try, so a message is never stored twice (#369). */
export type UnsentMessage = { clientKey: string; body: string; createdAt: string; failed: boolean };
/** Sends one message: the stored message, or null when it failed (and the reason was shown). */
export type Deliver = (body: string, clientKey: string) => Promise<DirectMessage | null>;
export type Outbox = {
  /** On their way or failed, in order. */
  unsent: UnsentMessage[];
  /** Arrived, but not taken over by the conversation's own list yet. */
  sent: DirectMessage[];
};

export const EMPTY_OUTBOX: Outbox = { unsent: [], sent: [] };

let owner: string | null = null;
let boxes = new Map<string, Outbox>();
let queues = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function update(to: string, change: (box: Outbox) => Outbox) {
  boxes.set(to, change(outboxOf(to)));
  listeners.forEach((listener) => listener());
}

export const outboxOf = (to: string): Outbox => boxes.get(to) ?? EMPTY_OUTBOX;

export function subscribeOutbox(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Another account in the same page starts empty, and what the last one left waiting is never sent. */
export function claimOutbox(viewerId: string) {
  if (owner && owner !== viewerId) {
    boxes = new Map();
    queues = new Map();
    listeners.forEach((listener) => listener());
  }
  owner = viewerId;
}

export function sendMessage(to: string, body: string, deliver: Deliver, clientKey = newClientKey()) {
  const item: UnsentMessage = { clientKey, body, createdAt: new Date().toISOString(), failed: false };
  update(to, (box) => ({ ...box, unsent: [...box.unsent, item] }));
  const waiting = () => outboxOf(to).unsent.some((m) => m.clientKey === clientKey);
  const run = async () => {
    if (!waiting()) return;
    const message = await deliver(body, clientKey).catch(() => null);
    if (!waiting()) return;
    update(to, ({ unsent, sent }) =>
      message
        ? { unsent: unsent.filter((m) => m.clientKey !== clientKey), sent: [...sent, message] }
        : { unsent: unsent.map((m) => (m.clientKey === clientKey ? { ...m, failed: true } : m)), sent }
    );
  };
  queues.set(to, (queues.get(to) ?? Promise.resolve()).then(run));
}

export function removeUnsent(to: string, clientKey: string) {
  update(to, (box) => ({ ...box, unsent: box.unsent.filter((m) => m.clientKey !== clientKey) }));
}

/** Sends a failed message again, after those already waiting. */
export function retryUnsent(to: string, item: UnsentMessage, deliver: Deliver) {
  // Already gone, like on a second click.
  if (!outboxOf(to).unsent.some((m) => m.clientKey === item.clientKey)) return;
  removeUnsent(to, item.clientKey);
  sendMessage(to, item.body, deliver, item.clientKey);
}

/** Hands over what arrived, now and from here on, to the conversation that shows it. */
export function takeSent(to: string, onSent: (messages: DirectMessage[]) => void) {
  const take = () => {
    const { sent } = outboxOf(to);
    if (sent.length === 0) return;
    update(to, (box) => ({ ...box, sent: [] }));
    onSent(sent);
  };
  take();
  return subscribeOutbox(take);
}

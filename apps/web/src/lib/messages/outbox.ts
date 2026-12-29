import type { DirectMessage } from "@aresocial/shared/api";
import { newClientKey } from "@aresocial/shared/client-key";
import { createMessageSender } from "@aresocial/shared/message-sender";
import { NETWORK_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";

/**
 * Messages on their way, by the other person's id (#383). They live outside
 * the conversation's component, so they outlast its move from `/messages/new`
 * to its own address, and leaving the chat. One is sent at a time per person,
 * so they arrive in the order they were written. Without a connection they
 * wait for it, and those behind them too (#539). A reload drops them.
 */

/**
 * `clientKey` stays the same on every try, so a message is never stored twice
 * (#369). `error` says why it failed; null while it's on its way.
 */
export type UnsentMessage = { clientKey: string; body: string; createdAt: string; error: string | null };
/** Sends one message. Rejects with a `SendError` when it failed. */
export type Deliver = (body: string, clientKey: string) => Promise<DirectMessage>;
/** Its message can be shown as is. */
export class SendError extends Error {}
export type Outbox = {
  /** On their way or failed, in order. */
  unsent: UnsentMessage[];
  /** Arrived, but not taken over by the conversation's own list yet. */
  sent: DirectMessage[];
};

export const EMPTY_OUTBOX: Outbox = { unsent: [], sent: [] };

const PROBE_TIMEOUT_MS = 10_000;

export const messageSender = createMessageSender({
  isLost: (error) => error instanceof SendError && error.message === NETWORK_MESSAGE,
  isReachable: () =>
    fetch("/api/unread", { cache: "no-store", signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) }).then(
      () => true,
      () => false
    ),
});

let owner: string | null = null;
let boxes = new Map<string, Outbox>();
let queues = new Map<string, Promise<void>>();
/** What was being typed when a new conversation moved to its own address (#539). */
let typed = new Map<string, string>();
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
    typed = new Map();
    listeners.forEach((listener) => listener());
    messageSender.wake();
  }
  owner = viewerId;
}

export function sendMessage(to: string, body: string, deliver: Deliver, clientKey = newClientKey()) {
  const item: UnsentMessage = { clientKey, body, createdAt: new Date().toISOString(), error: null };
  update(to, (box) => ({ ...box, unsent: [...box.unsent, item] }));
  const waiting = () => outboxOf(to).unsent.some((m) => m.clientKey === clientKey);
  const run = async () => {
    if (!waiting()) return;
    try {
      const message = await messageSender.send(clientKey, () => deliver(body, clientKey), waiting);
      if (!waiting()) return;
      update(to, ({ unsent, sent }) => ({ unsent: unsent.filter((m) => m.clientKey !== clientKey), sent: [...sent, message] }));
    } catch (failure) {
      if (!waiting()) return;
      const error = failure instanceof SendError ? failure.message : UNEXPECTED_MESSAGE;
      update(to, ({ unsent, sent }) => ({ unsent: unsent.map((m) => (m.clientKey === clientKey ? { ...m, error } : m)), sent }));
    }
  };
  queues.set(to, (queues.get(to) ?? Promise.resolve()).then(run));
}

export function removeUnsent(to: string, clientKey: string) {
  update(to, (box) => ({ ...box, unsent: box.unsent.filter((m) => m.clientKey !== clientKey) }));
  // One that waited for the connection lets those behind it go on.
  messageSender.wake();
}

/** Sends a failed message again, after those already waiting. */
export function retryUnsent(to: string, item: UnsentMessage, deliver: Deliver) {
  // Already gone, like on a second click.
  if (!outboxOf(to).unsent.some((m) => m.clientKey === item.clientKey)) return;
  removeUnsent(to, item.clientKey);
  sendMessage(to, item.body, deliver, item.clientKey);
}

/** Keeps the text of a new conversation's box for its own address. Leaving for another page keeps nothing. */
export function keepTyped(to: string, text: string) {
  if (text && outboxOf(to).sent.length > 0) typed.set(to, text);
}

/** The kept text, once. */
export function takeTyped(to: string): string {
  const text = typed.get(to) ?? "";
  typed.delete(to);
  return text;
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

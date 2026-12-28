"use client";

import type { ConversationSummary, DirectMessage, MessagePerson } from "@aresocial/shared/api";
import { GLOBAL_MODERATOR_BADGE } from "@aresocial/shared/badges";
import { ConversationView } from "@/components/messages/conversation-view";
import { MessageButton } from "@/components/messages/message-button";
import { Inbox, InboxHeader } from "@/components/messages/messages-shell";
import { WhoCanMessageCard } from "@/components/settings/who-can-message-card";
import { Section } from "./section";

/** Direct messages (#340) with sample data. Sending and menus call the real actions, so they fail here. */

const ME = "me";
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const person = (id: string, handle: string, extra: Partial<MessagePerson> = {}): MessagePerson => ({
  id,
  username: handle,
  handle,
  name: null,
  image: null,
  badge: null,
  deleted: false,
  ...extra,
});
const msg = (id: string, conversationId: string, senderId: string, body: string | null, minutes: number, state: DirectMessage["state"] = "visible"): DirectMessage => ({
  id,
  conversationId,
  senderId,
  body,
  createdAt: ago(minutes),
  state,
});

const DENIZ = person("u-deniz", "deniz.k");
const MOD = person("u-mod", "aresocial.mod", { badge: GLOBAL_MODERATOR_BADGE });

const THREAD: DirectMessage[] = [
  msg("m1", "c1", DENIZ.id, "Hey! Are you still running the Saturday group?", 60 * 26),
  msg("m2", "c1", ME, "Yes, 8:00 at the north gate. Route is here: https://example.com/route", 60 * 25),
  msg("m3", "c1", DENIZ.id, null, 60 * 25 - 5, "deleted"),
  msg("m4", "c1", DENIZ.id, "Great, I'll bring two friends.\nIs that okay?", 12),
  msg("m5", "c1", ME, "Of course, the more the better.", 3),
];

const INBOX: ConversationSummary[] = [
  { id: "c1", other: DENIZ, lastMessage: THREAD[4]!, lastMessageAt: THREAD[4]!.createdAt, unread: 0 },
  {
    id: "c2",
    other: MOD,
    lastMessage: msg("m6", "c2", MOD.id, "Thanks for the report, we've looked into it.", 90),
    lastMessageAt: ago(90),
    unread: 1,
  },
  {
    id: "c3",
    other: person("u-gone", "Deleted account", { username: null, deleted: true }),
    lastMessage: msg("m7", "c3", ME, "See you there", 60 * 24 * 9),
    lastMessageAt: ago(60 * 24 * 9),
    unread: 0,
  },
];

export function MessagesPreview() {
  return (
    <div className="space-y-8 pb-10">
      <Section title="Messages" description="Inbox and conversation side by side on desktop; one at a time on phones.">
        <div className="flex h-[560px] overflow-hidden rounded-card border border-line bg-surface">
          <div className="flex w-72 shrink-0 flex-col border-r border-line max-md:hidden">
            <InboxHeader />
            <Inbox initial={{ conversations: INBOX, nextCursor: null }} viewer={ME} open="c1" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <ConversationView
              viewer={ME}
              conversation={{
                id: "c1",
                other: DENIZ,
                messages: THREAD,
                nextCursor: null,
                canSend: { allowed: true, reason: null, conversationId: "c1" },
              }}
            />
          </div>
        </div>
      </Section>

      <Section title="When you can't send" description="The reason replaces the composer, or sits above it while it has text.">
        <div className="flex h-72 flex-col overflow-hidden rounded-card border border-line bg-surface">
          <ConversationView
            viewer={ME}
            conversation={{
              id: "c3",
              other: INBOX[2]!.other,
              messages: [INBOX[2]!.lastMessage!],
              nextCursor: null,
              canSend: { allowed: false, reason: "This account has been deleted.", conversationId: "c3" },
            }}
          />
        </div>
      </Section>

      <Section title="Profile button" description="Disabled with the reason in a popover when you can't message them.">
        <div className="flex gap-2">
          <MessageButton userId="u-deniz" eligibility={{ allowed: true, reason: null, conversationId: null }} />
          <MessageButton
            userId="u-x"
            eligibility={{ allowed: false, reason: "u/ece only takes messages from people in their communities.", conversationId: null }}
          />
        </div>
      </Section>

      <Section title="Who can message me" description="Settings → Privacy.">
        <WhoCanMessageCard value="COMMUNITIES" />
      </Section>
    </div>
  );
}

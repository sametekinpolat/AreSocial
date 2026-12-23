import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { MessagesShell } from "@/components/messages/messages-shell";
import { loginHref } from "@/lib/auth-redirect";
import { countUnreadConversations, listConversations } from "@/lib/services/messages";

export const dynamic = "force-dynamic";

/** "(2) Messages · AreSocial" while conversations are unread. */
export async function generateMetadata(): Promise<Metadata> {
  const session = await auth();
  const unread = session?.user?.id ? await countUnreadConversations(session.user.id) : 0;
  return { title: unread > 0 ? `(${unread}) Messages` : "Messages" };
}

/** Direct messages (#340): the inbox next to the open conversation. */
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect(loginHref("/messages"));
  const inbox = await listConversations(session.user.id);
  return (
    <MessagesShell inbox={inbox.ok ? inbox.data : { conversations: [], nextCursor: null }}>{children}</MessagesShell>
  );
}

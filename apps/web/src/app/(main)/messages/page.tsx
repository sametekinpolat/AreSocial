import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { auth } from "@/auth";
import { EmptyState } from "@/components/ui/empty-state";
import { countUnreadConversations } from "@/lib/services/messages";

/**
 * "(2) Messages · AreSocial" while conversations are unread. Not in the layout:
 * opening a conversation would wait for the count before showing anything (#486).
 */
export async function generateMetadata(): Promise<Metadata> {
  const session = await auth();
  const unread = session?.user?.id ? await countUnreadConversations(session.user.id) : 0;
  return { title: unread > 0 ? `(${unread}) Messages` : "Messages" };
}

/** Desktop: the pane next to the inbox before a conversation is picked. Phones show the inbox instead. */
export default function MessagesPage() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <EmptyState
        icon={<MessageCircle />}
        title="Pick a conversation"
        description="Or start one from someone's profile with the Message button."
      />
    </div>
  );
}

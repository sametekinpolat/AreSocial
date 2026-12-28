import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { InboxLoading } from "@/components/loading/page-skeletons";
import { Inbox, MessagesShell } from "@/components/messages/messages-shell";
import { loginHref } from "@/lib/auth-redirect";
import { listConversations } from "@/lib/services/messages";

export const dynamic = "force-dynamic";

async function LoadedInbox({ userId }: { userId: string }) {
  const inbox = await listConversations(userId);
  return <Inbox initial={inbox.ok ? inbox.data : { conversations: [], nextCursor: null }} />;
}

/**
 * Direct messages (#340): the inbox next to the open conversation. The inbox
 * loads inside the frame. Don't add a `loading.tsx` next to this file: the
 * Messages icon would then load the inbox in the background on every page (#486).
 */
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect(loginHref("/messages"));
  return (
    <MessagesShell
      inbox={
        <Suspense fallback={<InboxLoading />}>
          <LoadedInbox userId={session.user.id} />
        </Suspense>
      }
    >
      {children}
    </MessagesShell>
  );
}

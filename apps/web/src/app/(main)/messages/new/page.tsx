import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { ConversationView } from "@/components/messages/conversation-view";
import { prisma } from "@/lib/prisma";
import { canMessage, personSelect, toPerson } from "@/lib/services/messages";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages" };

/**
 * `/messages/new?to={userId}` (#340): a conversation about to start, from a
 * profile's Message button. One that already exists opens instead.
 */
export default async function NewConversationPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { to } = await searchParams;
  const session = await auth();
  if (!session?.user?.id || !to || !/^[0-9a-f-]{36}$/i.test(to)) notFound();
  const [eligibility, user] = await Promise.all([
    canMessage(session.user.id, to),
    prisma.user.findUnique({ where: { id: to }, select: personSelect }),
  ]);
  if (!user) notFound();
  if (eligibility.conversationId) redirect(`/messages/${eligibility.conversationId}`);
  return (
    <ConversationView
      key={to}
      conversation={{ id: null, other: toPerson(user), messages: [], nextCursor: null, canSend: eligibility }}
    />
  );
}

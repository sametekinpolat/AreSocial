import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { ConversationView } from "@/components/messages/conversation-view";
import { getConversation } from "@/lib/services/messages";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages" };

/** One conversation (#340). Anyone but its two people gets a 404. */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const result = await getConversation(session.user.id, id);
  if (!result.ok) notFound();
  // A new key per conversation, so switching starts fresh.
  return <ConversationView key={id} conversation={result.data} />;
}

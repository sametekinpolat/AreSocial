import { MessageCircle } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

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

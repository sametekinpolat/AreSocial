import { router } from "expo-router";
import { MessageCircle } from "lucide-react-native";
import { Button, useToast } from "@/components/ui";
import { useCanMessage } from "@/hooks/use-messages";

/**
 * "Message" on a profile (#341), like the web's. Opens the conversation you
 * already have, or a new one. When you can't message them it looks
 * disabled, and tapping it says why.
 */
export function MessageButton({ userId, username }: { userId: string; username: string }) {
  const toast = useToast();
  const eligibility = useCanMessage(userId);
  const data = eligibility.data;
  const open = data && (data.allowed || data.conversationId);

  return (
    <Button
      size="sm"
      variant="outline"
      icon={MessageCircle}
      loading={eligibility.isPending}
      accessibilityState={{ disabled: !open }}
      accessibilityHint={data && !open ? (data.reason ?? undefined) : undefined}
      className={data && !open ? "opacity-50" : undefined}
      onPress={() => {
        if (!data) return;
        if (data.conversationId) return router.push({ pathname: "/messages/[id]", params: { id: data.conversationId } });
        if (data.allowed) return router.push({ pathname: "/messages/new", params: { username } });
        toast(data.reason ?? "You can't message this person.");
      }}
    >
      Message
    </Button>
  );
}

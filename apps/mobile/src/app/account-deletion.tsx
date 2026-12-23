import { useState } from "react";
import { CalendarX2, LogOut, RotateCcw } from "lucide-react-native";
import { Button, InlineAlert, Screen, SectionCard, Text, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/**
 * The only screen an account waiting for deletion sees (#144), like the
 * web's: when it happens, Cancel deletion, Sign out.
 */
export default function AccountDeletionScreen() {
  const { deletion, reload, updateAccount, signOut } = useSession();
  const toast = useToast();
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!deletion) return null;

  async function cancel() {
    setCancelling(true);
    setError(null);
    try {
      await api.me.deletion.cancel();
      updateAccount({ deletion: null });
      void reload();
      toast("Deletion cancelled. Welcome back!", "success");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <Screen className="justify-center">
      <SectionCard icon={CalendarX2} title={`Your account will be deleted on ${longDate(deletion.scheduledAt)}`}>
        <Text variant="muted">
          {deletion.removesContent
            ? "Your profile, posts and comments are hidden until then. Cancel to get everything back exactly as it was."
            : "Your profile is hidden and your posts and comments show as [deleted] until then. Cancel to get everything back exactly as it was."}
        </Text>
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <Button block icon={RotateCcw} loading={cancelling} onPress={cancel}>
          Cancel deletion
        </Button>
        <Button block variant="ghost" icon={LogOut} disabled={cancelling} onPress={signOut}>
          Sign out
        </Button>
      </SectionCard>
    </Screen>
  );
}

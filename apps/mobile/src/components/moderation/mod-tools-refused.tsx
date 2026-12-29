import { CloudOff, ShieldX } from "lucide-react-native";
import { TwoFactorRequired } from "@/components/auth/two-factor-prompt";
import { Button, EmptyState } from "@/components/ui";
import { useTwoFactorStatus } from "@/hooks/use-two-factor";
import { errorMessage, isApiError } from "@/lib/errors";

/** Instead of mod tools that didn't open. `title` and `description` are for someone without the role. */
export function ModToolsRefused({ error, onRetry, title, description }: { error: unknown; onRetry: () => void; title: string; description: string }) {
  const twoFactor = useTwoFactorStatus();
  if (isApiError(error, "FORBIDDEN")) {
    // A global moderator's powers wait for an authenticator app (#350).
    return twoFactor.data?.required ? <TwoFactorRequired /> : <EmptyState icon={ShieldX} title={title} description={description} />;
  }
  return (
    <EmptyState
      icon={CloudOff}
      tone="danger"
      title="Couldn't load mod tools"
      description={errorMessage(error)}
      action={<Button onPress={onRetry}>Try again</Button>}
    />
  );
}

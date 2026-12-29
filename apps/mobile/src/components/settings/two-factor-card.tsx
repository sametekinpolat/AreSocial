import type { ReactNode } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { KeyRound, ShieldCheck, type LucideIcon } from "lucide-react-native";
import type { TwoFactorStatus } from "@aresocial/shared/api";
import { formatDateTime } from "@aresocial/shared/event-time";
import { formatRelativeDate } from "@aresocial/shared/format";
import { FEW_RECOVERY_CODES } from "@aresocial/shared/two-factor";
import { known } from "@aresocial/shared/unknown";
import { TWO_FACTOR_METHODS, type TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { Button, Chip, InlineAlert, SectionCard, Skeleton, Text, useToast } from "@/components/ui";
import { useTwoFactorActions, useTwoFactorStatus } from "@/hooks/use-two-factor";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";
import { TWO_FACTOR_METHOD } from "./two-factor-methods";

/** What the change screen is for; `method` picks the method to add or remove. */
export type TwoFactorTask = "add" | "remove" | "codes" | "off";
const open = (task: TwoFactorTask, method?: TwoFactorMethodName) =>
  router.push({ pathname: "/two-factor-settings", params: method ? { task, method } : { task } });

/** Settings → Account → Two-factor authentication (#350), like the web's card. Each change opens its own screen. */
export function TwoFactorCard({ hasPassword }: { hasPassword: boolean }) {
  const status = useTwoFactorStatus();
  return (
    <SectionCard
      icon={ShieldCheck}
      title="Two-factor authentication"
      description="Ask for a code as well as your password when you sign in, so a stolen password isn't enough."
      action={status.data && <Chip tone={status.data.enabled ? "success" : "neutral"} label={status.data.enabled ? "On" : "Off"} />}
    >
      {status.data ? (
        <Body status={status.data} hasPassword={hasPassword} />
      ) : status.isPending ? (
        <Skeleton className="h-16 w-full rounded-card" />
      ) : (
        <InlineAlert tone="danger">{errorMessage(status.error)}</InlineAlert>
      )}
    </SectionCard>
  );
}

function Body({ status, hasPassword }: { status: TwoFactorStatus; hasPassword: boolean }) {
  const used = status.methods.map((m) => m.method);
  const missing = TWO_FACTOR_METHODS.filter((m) => !used.includes(m));
  const few = status.recoveryCodesLeft <= FEW_RECOVERY_CODES;

  return (
    <View className="gap-4">
      {status.pendingResetAt && <PendingReset at={status.pendingResetAt} />}
      {status.required && (
        <InlineAlert tone="tint">
          {"Global moderators need an authenticator app to use the moderation tools. Email codes alone aren't enough."}
        </InlineAlert>
      )}
      {!hasPassword ? (
        <Text variant="small">
          {"Set a password above first. If you sign in with a linked account, that account's own two-factor authentication protects you."}
        </Text>
      ) : !status.enabled ? (
        <View className="flex-row justify-end">
          <Button size="sm" accessibilityLabel="Turn on two-factor authentication" onPress={() => open("add")}>
            Turn on
          </Button>
        </View>
      ) : (
        <>
          {status.methods.map(({ method, addedAt }) => {
            // A method newer than this app (#444) is listed, but can only be removed on the website.
            const kind = known(TWO_FACTOR_METHOD, method, "two-factor method");
            const { label, icon } = kind ?? { label: "Another method", icon: ShieldCheck };
            return (
              <Row key={method} icon={icon} label={label} detail={`Added ${formatRelativeDate(addedAt)}`}>
                {kind && used.length > 1 && (
                  <Button size="sm" variant="ghost" accessibilityLabel={`Remove ${label.toLowerCase()}`} onPress={() => open("remove", method)}>
                    Remove
                  </Button>
                )}
              </Row>
            );
          })}
          <Row icon={KeyRound} label="Recovery codes" detail={few ? `Only ${status.recoveryCodesLeft} left` : `${status.recoveryCodesLeft} left`}>
            <Button size="sm" variant={few ? "soft" : "ghost"} onPress={() => open("codes")}>
              Make new codes
            </Button>
          </Row>
          <View className="flex-row flex-wrap justify-end gap-2">
            {missing.map((method) => (
              <Button key={method} size="sm" variant="outline" onPress={() => open("add", method)}>
                {TWO_FACTOR_METHOD[method].add}
              </Button>
            ))}
            <Button size="sm" variant="danger" accessibilityLabel="Turn off two-factor authentication" onPress={() => open("off")}>
              Turn off
            </Button>
          </View>
        </>
      )}
    </View>
  );
}

function Row({ icon: Icon, label, detail, children }: { icon: LucideIcon; label: string; detail: string; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      <View className="size-9 items-center justify-center rounded-control bg-surface-2">
        <Icon size={16} color={colors["fg-muted"]} />
      </View>
      <View className="min-w-0 flex-1">
        <Text variant="label">{label}</Text>
        <Text variant="small">{detail}</Text>
      </View>
      {children}
    </View>
  );
}

/** A moderator's reset that is still waiting: whoever asked for it may not be the owner. */
function PendingReset({ at }: { at: string }) {
  const { cancelReset } = useTwoFactorActions();
  const toast = useToast();
  const when = formatDateTime(at);
  return (
    <View className="gap-2">
      <InlineAlert tone="danger" announce={false}>
        {`The AreSocial team was asked to turn this off for you. It happens on ${when}. If you didn't ask, cancel it and change your password.`}
      </InlineAlert>
      <View className="flex-row justify-end">
        <Button
          size="sm"
          variant="outline"
          loading={cancelReset.isPending}
          onPress={() =>
            cancelReset.mutate(undefined, { onSuccess: (r) => toast(r.message, "success"), onError: (e) => toast(errorMessage(e), "danger") })
          }
        >
          Cancel the reset
        </Button>
      </View>
    </View>
  );
}

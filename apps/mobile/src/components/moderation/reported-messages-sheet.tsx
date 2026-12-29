import { Fragment } from "react";
import { View } from "react-native";
import type { ReportedMessageContext } from "@aresocial/shared/api";
import { goneLabel, newDay, timeLabel } from "@aresocial/shared/message-format";
import { MessageText, personName, PersonLine } from "@/components/messages/message-parts";
import { Button, Chip, InlineAlert, Sheet, Skeleton, Text } from "@/components/ui";
import type { useOpenReportedMessages } from "@/hooks/use-moderation";
import { cx } from "@/lib/cx";
import { errorMessage } from "@/lib/errors";

/**
 * A reported message with the ones around it (#464), deleted text included,
 * like the web's. `messages` loads on the button press, which is logged, and
 * closing the sheet drops the text.
 */
export function ReportedMessagesSheet({ messages, onClose }: { messages: ReturnType<typeof useOpenReportedMessages>; onClose: () => void }) {
  return (
    <Sheet open={!messages.isIdle} onClose={onClose} title="Reported message">
      <Text variant="small">Opening this is logged. Read only what you need to decide on the report.</Text>
      {messages.data ? (
        <Messages context={messages.data} />
      ) : messages.isError ? (
        <InlineAlert tone="danger">{errorMessage(messages.error)}</InlineAlert>
      ) : (
        <View accessibilityLabel="Loading messages" className="gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-control" />
          ))}
        </View>
      )}
      <Button block variant="ghost" onPress={onClose}>
        Close
      </Button>
    </Sheet>
  );
}

function Messages({ context }: { context: ReportedMessageContext }) {
  const dates = context.messages.map((m) => m.createdAt);
  return (
    <>
      <View className="flex-row flex-wrap gap-3 border-b border-line pb-3">
        {context.participants.map((p) => (
          <PersonLine key={p.id} person={p} size="sm" />
        ))}
      </View>
      <View className="gap-2">
        {context.messages.map((m, i) => {
          const day = newDay(dates, i);
          const reported = m.id === context.messageId;
          const sender = context.participants.find((p) => p.id === m.senderId);
          return (
            <Fragment key={m.id}>
              {day && <Text className="py-1 text-center font-body-semibold text-xs text-fg-subtle">{day}</Text>}
              <View className={cx("gap-1 rounded-control border px-3 py-2", reported ? "border-danger bg-danger-soft" : "border-line bg-surface-2")}>
                <View className="flex-row flex-wrap items-center gap-1.5">
                  <Text className="font-body-semibold text-xs text-fg">{sender ? personName(sender) : "Unknown"}</Text>
                  <Text className="font-body text-xs text-fg-muted">{timeLabel(m.createdAt)}</Text>
                  {reported && <Chip tone="danger" label="Reported" />}
                  {m.state !== "visible" && <Chip tone="neutral" label={goneLabel(m.state)} />}
                </View>
                {m.text ? (
                  <MessageText text={m.text} className="font-body text-sm text-fg" />
                ) : (
                  <Text className="font-body text-sm italic text-fg-muted">Text no longer kept.</Text>
                )}
              </View>
            </Fragment>
          );
        })}
      </View>
    </>
  );
}

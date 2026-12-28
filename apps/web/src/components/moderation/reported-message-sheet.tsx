"use client";

import { Fragment, useState } from "react";
import { Eye, ShieldAlert } from "lucide-react";
import type { ReportedMessageContext } from "@aresocial/shared/api";
import { reportedMessageContextAction } from "@/actions/messages";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Chip } from "@/components/ui/chip";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/utils";
import { MessageText, PersonLine, goneLabel, newDay, timeLabel } from "@/components/messages/message-parts";

/**
 * Global moderators: "Open messages" on a message report (#340). Shows the
 * reported message with the ones around it, deleted text included. The
 * messages load only when the moderator opens the sheet, and every opening
 * is logged as evidence access (VIEW_MESSAGES).
 */
export function ReportedMessageButton({ reportId }: { reportId: string }) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState<ReportedMessageContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, send] = useSend();

  const openSheet = () => {
    setOpen(true);
    setError(null);
    send(async () => {
      const result = await callAction(() => reportedMessageContextAction(reportId));
      if (result.ok) setContext(result.data);
      else setError(result.error);
    });
  };

  const sender = (id: string) => context?.participants.find((p) => p.id === id);
  const dates = context?.messages.map((m) => m.createdAt) ?? [];

  return (
    <>
      <Button size="sm" variant="outline" onClick={openSheet} className="mt-2">
        <Eye /> Open messages
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side={isDesktop ? "right" : "bottom"} className="max-h-[90dvh] sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Reported message</SheetTitle>
            <SheetDescription className="flex items-start gap-1.5">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              Opening this is logged. Read only what you need to decide on the report.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {error && <InlineAlert tone="danger">{error}</InlineAlert>}
            {loading && !context && <p className="py-6 text-center text-sm text-fg-muted">Loading…</p>}
            {context && (
              <>
                <div className="mb-3 flex flex-wrap gap-3 border-b border-line pb-3">
                  {context.participants.map((p) => (
                    <PersonLine key={p.id} person={p} size="sm" link />
                  ))}
                </div>
                <ol className="space-y-2">
                  {context.messages.map((m, i) => {
                    const day = newDay(dates, i);
                    const reported = m.id === context.messageId;
                    const who = sender(m.senderId);
                    return (
                      <Fragment key={m.id}>
                        {day && (
                          <li role="separator" className="py-1 text-center text-xs font-semibold text-fg-subtle">
                            {day}
                          </li>
                        )}
                        <li
                          className={cn(
                            "rounded-control px-3 py-2 text-sm",
                            reported ? "bg-danger-soft ring-2 ring-danger/40" : "bg-surface-2"
                          )}
                        >
                          <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-xs text-fg-muted">
                            <span className="font-semibold text-fg">
                              {who ? (who.deleted ? who.handle : `u/${who.handle}`) : "Unknown"}
                            </span>
                            <time dateTime={m.createdAt}>{timeLabel(m.createdAt)}</time>
                            {reported && <Chip tone="danger">Reported</Chip>}
                            {m.state !== "visible" && <Chip tone="neutral">{goneLabel(m.state)}</Chip>}
                          </div>
                          {m.text ? (
                            <MessageText text={m.text} />
                          ) : (
                            <p className="italic text-fg-subtle">Text no longer kept.</p>
                          )}
                        </li>
                      </Fragment>
                    );
                  })}
                </ol>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

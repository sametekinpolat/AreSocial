"use client";

import { useState } from "react";
import { Clapperboard, ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { PageHeader } from "@/components/ui/page-header";
import { RelativeTime } from "@/components/ui/relative-time";
import { SectionCard } from "@/components/ui/section-card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useSend } from "@/hooks/use-send";
import { setUploadSwitchAction } from "@/actions/upload-switches";
import { callAction } from "@/lib/call-action";
import type { UploadSwitchDetail } from "@/lib/services/upload-switches";
import {
  DEFAULT_UPLOAD_SWITCHES,
  UPLOAD_KIND_LABEL,
  UPLOAD_SWITCH_MESSAGE_MAX,
  uploadNotice,
  type UploadKind,
  type UploadSwitchState,
} from "@aresocial/shared/upload-switches";

const STATE_OPTIONS: { value: UploadSwitchState; label: string }[] = [
  { value: "on", label: "On" },
  { value: "maintenance", label: "Maintenance" },
  { value: "off", label: "Off" },
];

const KIND_ICON: Record<UploadKind, React.ReactNode> = { photos: <ImagePlus />, video: <Clapperboard /> };

const KIND_SCOPE: Record<UploadKind, string> = {
  photos: "Post photos, avatars and banners.",
  video: "Video posts.",
};

/**
 * Upload switches (#331): turn photo or video uploads on, off or into
 * maintenance without a new build. The server enforces each change on the
 * next upload; uploads already under way may finish. Every change is logged.
 */
export function UploadSwitchesScreen({ switches }: { switches: UploadSwitchDetail[] }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:py-8">
      <PageHeader
        back={{ href: "/moderation", label: "Mod tools" }}
        title="Uploads"
        description="Pause uploads during an incident or keep them off until they're ready. Web and app follow a change right away."
      />
      <div className="space-y-5">
        {switches.map((s) => (
          <SwitchCard key={s.kind} detail={s} switches={switches} />
        ))}
      </div>
    </div>
  );
}

function SwitchCard({ detail, switches }: { detail: UploadSwitchDetail; switches: UploadSwitchDetail[] }) {
  const [state, setState] = useState(detail.state);
  const [message, setMessage] = useState(detail.message ?? "");
  const [isPending, send] = useSend();
  const changed = state !== detail.state || message.trim() !== (detail.message ?? "");
  const id = `upload-switch-${detail.kind}`;
  // What members will see, as the picker shows it.
  const preview = uploadNotice(
    {
      ...DEFAULT_UPLOAD_SWITCHES,
      ...Object.fromEntries(switches.map((s) => [s.kind, s])),
      [detail.kind]: { state, message: message.trim() || null },
    },
    detail.kind
  );

  function save() {
    send(async () => {
      const result = await callAction(() => setUploadSwitchAction({ kind: detail.kind, state, message }));
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });
  }

  return (
    <SectionCard icon={KIND_ICON[detail.kind]} title={UPLOAD_KIND_LABEL[detail.kind]} description={KIND_SCOPE[detail.kind]}>
      <div className="space-y-4">
        <div className="space-y-2">
          <SegmentedControl
            aria-label={`${UPLOAD_KIND_LABEL[detail.kind]} uploads`}
            options={STATE_OPTIONS.map((o) => ({ ...o, disabled: o.value === "on" && !detail.built }))}
            value={state}
            onChange={setState}
            tone="tint"
          />
          {!detail.built && (
            <p className="text-sm text-fg-muted">Available once {UPLOAD_KIND_LABEL[detail.kind].toLowerCase()} posts are built.</p>
          )}
        </div>
        <Field
          id={id}
          label="Message"
          optional
          hint="Shown with the notice, e.g. when uploads will be back."
          count={message.length}
          max={UPLOAD_SWITCH_MESSAGE_MAX}
        >
          <Textarea
            id={id}
            rows={2}
            value={message}
            maxLength={UPLOAD_SWITCH_MESSAGE_MAX}
            disabled={state === "on"}
            onChange={(e) => setMessage(e.target.value)}
          />
        </Field>
        {preview && <InlineAlert>{preview}</InlineAlert>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-fg-muted">
            {detail.updatedAt ? (
              <>
                Changed by {detail.updatedBy ? `u/${detail.updatedBy.username ?? detail.updatedBy.name}` : "a former moderator"}{" "}
                <RelativeTime date={detail.updatedAt} suffix />
              </>
            ) : (
              "Never changed: using the default."
            )}
          </p>
          <Button type="button" size="sm" disabled={!changed || isPending} onClick={save}>
            {isPending && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}

import { useState } from "react";
import { Pressable, View } from "react-native";
import { Ban, MicOff, Trash2, Undo2 } from "lucide-react-native";
import { MOD_REASON_MAX, reasonLabel, restoreHint } from "@aresocial/shared/moderation";
import { EVENT_TAKEN_DOWN_HINT } from "@aresocial/shared/validations/events";
import { RESTRICTION_EFFECTS } from "@aresocial/shared/restrictions";
import type { ReportUserActionKey } from "@aresocial/shared/validations/api";
import { Button, Field, InlineAlert, Input, Sheet, Text, ToggleChip } from "@/components/ui";
import { cx } from "@/lib/cx";

/**
 * The moderator's sheets (#270), the web's inline forms on a phone: remove
 * with a reason (its author sees it, #537), resolve a report with an action, and mute or ban.
 * Each one only collects the input; the screen or menu that owns it runs
 * the action, because a sheet's content unmounts when it closes. That also
 * resets the form each time it opens. `error` is why the last try failed,
 * from `useSheetError` (#491).
 */

/** "Why is this post being removed? (optional, shown to the user)", like the web's RemovalForm. */
export function RemovalSheet({ open, ...form }: RemovalFormProps & { open: boolean }) {
  return (
    <Sheet open={open} onClose={form.onClose} title={`Remove ${form.what}?`}>
      <RemovalForm {...form} />
    </Sheet>
  );
}

type RemovalFormProps = {
  what: "post" | "comment" | "message";
  /** The post announces an event, which goes too (#411). */
  isEvent?: boolean;
  /** What else the moderator should know first. */
  note?: string;
  /** The AreSocial team always gives one. */
  reasonRequired?: boolean;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason: string | undefined) => void;
};

function RemovalForm({ what, isEvent = false, note, reasonRequired = false, pending, error, onClose, onConfirm }: RemovalFormProps) {
  const [reason, setReason] = useState("");
  return (
    <>
      {isEvent && <Text variant="small">{EVENT_TAKEN_DOWN_HINT}</Text>}
      {note && <Text variant="small">{note}</Text>}
      <Field label={reasonLabel(reasonRequired, `Why is this ${what} being removed?`)}>
        <Input value={reason} onChangeText={setReason} placeholder="Breaks rule 2: no spam" accessibilityLabel="Reason" maxLength={MOD_REASON_MAX} />
      </Field>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button block variant="danger" icon={Trash2} loading={pending} disabled={reasonRequired && !reason.trim()} onPress={() => onConfirm(reason.trim() || undefined)}>
        {`Remove ${what}`}
      </Button>
      <Button block variant="ghost" disabled={pending} onPress={onClose}>
        Cancel
      </Button>
    </>
  );
}

type RestoreFormProps = { what: "post" | "comment"; pending: boolean; error: string | null; onClose: () => void; onConfirm: (reason: string | undefined) => void };

/** Bringing back a post or comment a moderator removed (#454), like the web's RestoreForm. */
export function RestoreSheet({ open, ...form }: RestoreFormProps & { open: boolean }) {
  return (
    <Sheet open={open} onClose={form.onClose} title={`Restore ${form.what}?`}>
      <RestoreForm {...form} />
    </Sheet>
  );
}

function RestoreForm({ what, pending, error, onClose, onConfirm }: RestoreFormProps) {
  const [reason, setReason] = useState("");
  return (
    <>
      <Text variant="small">{restoreHint(what)}</Text>
      <Field label={reasonLabel(false, `Why is this ${what} being restored?`)}>
        <Input value={reason} onChangeText={setReason} placeholder="Removed by mistake" accessibilityLabel="Reason" maxLength={MOD_REASON_MAX} />
      </Field>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button block icon={Undo2} loading={pending} onPress={() => onConfirm(reason.trim() || undefined)}>
        {`Restore ${what}`}
      </Button>
      <Button block variant="ghost" disabled={pending} onPress={onClose}>
        Cancel
      </Button>
    </>
  );
}

export const REPORT_ACTIONS: { value: ReportUserActionKey; label: string; hint: string; danger?: boolean }[] = [
  { value: "none", label: "No action", hint: "Mark as handled" },
  { value: "mute_1d", label: "Mute 1 day", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "mute_2d", label: "Mute 2 days", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "mute_7d", label: "Mute 7 days", hint: RESTRICTION_EFFECTS.MUTE },
  { value: "ban", label: "Ban", hint: RESTRICTION_EFFECTS.BAN, danger: true },
];

/** One choice in a grid of options, like the web's radio cards. */
function OptionCard({ label, hint, selected, danger, onPress }: { label: string; hint?: string; selected: boolean; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={cx(
        "min-w-[46%] flex-1 rounded-control border px-3 py-2.5",
        selected ? (danger ? "border-danger bg-danger-soft" : "border-tint bg-tint-softer") : "border-line bg-surface"
      )}
    >
      <Text className={cx("font-body-semibold text-sm", danger ? "text-danger" : "text-fg")}>{label}</Text>
      {hint && <Text className="font-body text-xs text-fg-subtle">{hint}</Text>}
    </Pressable>
  );
}

/** Resolving a report: the action against the reported user, and a reason, which a ban needs. */
export function ResolveSheet({
  open,
  target,
  removesContent,
  isEvent = false,
  canRestrict,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  /** Who the action is against, e.g. "u/ada". */
  target: string;
  /** "post" or "comment" when resolving removes it. */
  removesContent: "post" | "comment" | null;
  /** That post announces an event, which goes too (#411). */
  isEvent?: boolean;
  /** Mutes and bans need "restrict users". */
  canRestrict: boolean;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (action: ReportUserActionKey, reason: string | undefined) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Resolve report">
      <ResolveForm target={target} removesContent={removesContent} isEvent={isEvent} canRestrict={canRestrict} pending={pending} error={error} onClose={onClose} onConfirm={onConfirm} />
    </Sheet>
  );
}

function ResolveForm({
  target,
  removesContent,
  isEvent = false,
  canRestrict,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  target: string;
  removesContent: "post" | "comment" | null;
  isEvent?: boolean;
  canRestrict: boolean;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (action: ReportUserActionKey, reason: string | undefined) => void;
}) {
  const [action, setAction] = useState<ReportUserActionKey>("none");
  const [reason, setReason] = useState("");
  const options = canRestrict ? REPORT_ACTIONS : REPORT_ACTIONS.filter((o) => o.value === "none");
  return (
    <>
      <Text variant="label">
        Action against <Text className="font-body-semibold text-sm text-tint-text">{target}</Text>
      </Text>
      {removesContent && <Text variant="small">Resolving removes the reported {removesContent}.{removesContent === "post" && isEvent && ` ${EVENT_TAKEN_DOWN_HINT}`}</Text>}
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {options.map((o) => (
          <OptionCard
            key={o.value}
            label={o.label}
            hint={o.value === "none" && removesContent ? "Remove it, nothing more" : o.hint}
            danger={o.danger}
            selected={action === o.value}
            onPress={() => setAction(o.value)}
          />
        ))}
      </View>
      {(action !== "none" || removesContent) && (
        <Field label={reasonLabel(action === "ban")}>
          <Input value={reason} onChangeText={setReason} placeholder="Repeated rule violations" accessibilityLabel="Reason" maxLength={MOD_REASON_MAX} />
        </Field>
      )}
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button block variant={action === "ban" ? "danger" : "primary"} loading={pending} disabled={action === "ban" && !reason.trim()} onPress={() => onConfirm(action, reason.trim() || undefined)}>
        {action === "ban" ? "Ban and resolve" : "Confirm"}
      </Button>
      <Button block variant="ghost" disabled={pending} onPress={onClose}>
        Cancel
      </Button>
    </>
  );
}

export const MUTE_DURATIONS = [
  { days: 1, label: "1 day" },
  { days: 3, label: "3 days" },
  { days: 7, label: "1 week" },
  { days: 30, label: "30 days" },
  { days: 0, label: "Until lifted" },
] as const;

export type RestrictInput = { username: string; type: "MUTE" | "BAN"; reason?: string; days?: number };

/**
 * Mute or ban, like the web's Bans & mutes form. `username` fills the field
 * when it's opened from someone's post or comment; `type` picks the tab.
 */
export function RestrictSheet({
  open,
  username: initialUsername,
  type: initialType = "MUTE",
  pending,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  username?: string;
  type?: "MUTE" | "BAN";
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (input: RestrictInput) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={initialType === "BAN" ? "Ban from the community" : "Mute in the community"}>
      <RestrictForm initialUsername={initialUsername} initialType={initialType} pending={pending} error={error} onClose={onClose} onConfirm={onConfirm} />
    </Sheet>
  );
}

function RestrictForm({
  initialUsername,
  initialType,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  initialUsername?: string;
  initialType: "MUTE" | "BAN";
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (input: RestrictInput) => void;
}) {
  const [username, setUsername] = useState(initialUsername ?? "");
  const [type, setType] = useState<"MUTE" | "BAN">(initialType);
  const [days, setDays] = useState<number>(7);
  const [reason, setReason] = useState("");
  const isBan = type === "BAN";
  const name = username.trim();
  return (
    <>
      <View accessibilityRole="radiogroup" className="flex-row gap-2">
        <OptionCard label="Mute" hint={RESTRICTION_EFFECTS.MUTE} selected={!isBan} onPress={() => setType("MUTE")} />
        <OptionCard label="Ban" hint={RESTRICTION_EFFECTS.BAN} danger selected={isBan} onPress={() => setType("BAN")} />
      </View>
      <Field label="Username">
        <Input
          value={username}
          onChangeText={setUsername}
          placeholder="username"
          accessibilityLabel="Username"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!initialUsername}
        />
      </Field>
      {!isBan && (
        <View className="gap-2">
          <Text variant="label">For how long?</Text>
          <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
            {MUTE_DURATIONS.map((d) => (
              <ToggleChip key={d.days} label={d.label} pressed={days === d.days} accessibilityRole="radio" onPress={() => setDays(d.days)} />
            ))}
          </View>
        </View>
      )}
      <Field label={reasonLabel(isBan)}>
        <Input value={reason} onChangeText={setReason} placeholder="Repeated rule violations" accessibilityLabel="Reason" maxLength={MOD_REASON_MAX} />
      </Field>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button
        block
        variant={isBan ? "danger" : "primary"}
        icon={isBan ? Ban : MicOff}
        loading={pending}
        disabled={!name || (isBan && !reason.trim())}
        onPress={() => onConfirm({ username: name, type, reason: reason.trim() || undefined, days: !isBan && days > 0 ? days : undefined })}
      >
        {isBan ? "Ban" : "Mute"}
      </Button>
      <Button block variant="ghost" disabled={pending} onPress={onClose}>
        Cancel
      </Button>
    </>
  );
}

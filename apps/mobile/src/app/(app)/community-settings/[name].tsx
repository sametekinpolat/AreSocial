import { useState } from "react";
import { Alert, Pressable, Switch, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { SignInRequired } from "@/components/auth/sign-in-required";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  CloudOff,
  Crown,
  DoorClosed,
  DoorOpen,
  PenLine,
  Plus,
  ScrollText,
  ShieldPlus,
  ShieldX,
  Tag,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react-native";
import { closedLabel, COMMUNITY_CLOSURE, COMMUNITY_DELETION, governsForPlatform } from "@aresocial/shared/communities";
import { MOD_REASON_MAX } from "@aresocial/shared/moderation";
import { ACCOUNT_BEING_DELETED_LABEL } from "@aresocial/shared/validations/account-deletion";
import type { CommunityRule, CommunitySettingsResponse, ModeratorPermissionSet, TeamModerator } from "@aresocial/shared/api";
import { isHexColor } from "@aresocial/shared/design";
import { RULE_LIMITS } from "@aresocial/shared/validations/community";
import { FLAIR_LIMITS, type ManagedFlair } from "@aresocial/shared/validations/flair";
import { FlairColorField } from "@/components/flairs/flair-color-field";
import { Avatar, Button, Chip, EmptyState, Field, InlineAlert, Input, Screen, SectionCard, Sheet, Skeleton, Text } from "@/components/ui";
import { useCommunitySettings, useSettingsAction } from "@/hooks/use-community-settings";
import { useSheetError } from "@/hooks/use-sheet-error";
import { api } from "@/lib/api";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { CommunityTheme, useTheme } from "@/theme/theme-provider";

/**
 * Community settings (#271), the web's Rules and Team & community tabs on a
 * phone: rules (add, edit, reorder, delete), post flairs (#320), the moderator team with each
 * one's permissions, and the community's status: close or reopen, transfer
 * ownership, delete. Sections the viewer can't use are left out; the server
 * refuses them anyway.
 */
export default function CommunitySettingsScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const { status } = useSession();
  const settings = useCommunitySettings(name);
  if (status !== "signed-in") return <SignInRequired />;

  return (
    <CommunityTheme name={name} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `Settings · c/${name}` }} />
      {settings.data ? (
        <Screen>
          <View className="gap-4">
            {settings.data.permissions.canManageSettings && <RulesSection data={settings.data} />}
            {settings.data.permissions.canManageSettings && <FlairsSection data={settings.data} />}
            {settings.data.permissions.canGovernCommunity && <TeamSection data={settings.data} />}
            {settings.data.permissions.canGovernCommunity && <StatusSection data={settings.data} />}
            {settings.data.permissions.isCommunityOwner && <DangerZone data={settings.data} />}
            {!settings.data.permissions.canManageSettings && !settings.data.permissions.canGovernCommunity && (
              <EmptyState icon={ShieldX} title="Nothing to change here" description="Ask the owner for the rules or team permission." />
            )}
          </View>
        </Screen>
      ) : settings.isPending ? (
        <View accessibilityLabel="Loading settings" className="gap-3 p-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-card" />
          ))}
        </View>
      ) : (
        <Screen>
          {isApiError(settings.error, "FORBIDDEN") ? (
            <EmptyState icon={ShieldX} title="You don't moderate this community" description="Only its moderators can change its settings." />
          ) : (
            <EmptyState
              icon={CloudOff}
              tone="danger"
              title="Couldn't load settings"
              description={errorMessage(settings.error)}
              action={<Button onPress={() => void settings.refetch()}>Try again</Button>}
            />
          )}
        </Screen>
      )}
    </CommunityTheme>
  );
}

// ─── Rules ───────────────────────────────────────────────────────────────────

type RuleDraft = { id: string | null; title: string; description: string };

function RulesSection({ data }: { data: CommunitySettingsResponse }) {
  const name = data.community.name;
  const { colors } = useTheme();
  const [editing, setEditing] = useState<RuleDraft | null>(null);
  const sheetError = useSheetError(editing !== null);
  const closeSheet = () => {
    sheetError.clear();
    setEditing(null);
  };
  const save = useSettingsAction(name, (d: RuleDraft) => {
    const input = { title: d.title.trim(), description: d.description.trim() || undefined };
    return d.id ? api.communities.settings.editRule(name, d.id, { ...input, description: input.description ?? null }) : api.communities.settings.addRule(name, input);
  }, { sheet: sheetError });
  const remove = useSettingsAction(name, (id: string) => api.communities.settings.deleteRule(name, id));
  const reorder = useSettingsAction(name, (ids: string[]) => api.communities.settings.reorderRules(name, ids));
  const rules = [...data.rules].sort((a, b) => a.displayOrder - b.displayOrder);
  const full = rules.length >= RULE_LIMITS.perCommunityMax;
  const busy = save.isPending || remove.isPending || reorder.isPending;

  const move = (index: number, by: -1 | 1) => {
    const ids = rules.map((r) => r.id);
    [ids[index], ids[index + by]] = [ids[index + by]!, ids[index]!];
    reorder.mutate(ids);
  };
  const confirmDelete = (rule: CommunityRule) =>
    Alert.alert(`Delete "${rule.title}"?`, "Members will no longer see it, and reports can't pick it.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(rule.id) },
    ]);

  return (
    <SectionCard
      title="Rules"
      icon={ScrollText}
      action={
        <Button size="sm" variant="soft" icon={Plus} disabled={full} onPress={() => setEditing({ id: null, title: "", description: "" })}>
          Add
        </Button>
      }
    >
      {full && (
        <Text variant="small">
          This community has {rules.length} rules, and it can have up to {RULE_LIMITS.perCommunityMax}. Delete one you no longer need to add another.
        </Text>
      )}
      <Text variant="label">
        Rules · {rules.length}/{RULE_LIMITS.perCommunityMax}
      </Text>
      {rules.length === 0 ? (
        <Text variant="small">No rules yet. Members pick a rule when they report something here.</Text>
      ) : (
        <View className="gap-3">
          {rules.map((rule, i) => (
            <View key={rule.id} className="flex-row items-start gap-2">
              <Text className="w-5 pt-0.5 font-body-bold text-sm text-tint-text">{i + 1}.</Text>
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="font-body-semibold text-sm text-fg">{rule.title}</Text>
                {rule.description && <Text variant="small">{rule.description}</Text>}
              </View>
              <IconButton side={4} label={`Move "${rule.title}" up`} disabled={i === 0 || busy} onPress={() => move(i, -1)}>
                <ArrowUp size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton side={4} label={`Move "${rule.title}" down`} disabled={i === rules.length - 1 || busy} onPress={() => move(i, 1)}>
                <ArrowDown size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton side={4} label={`Edit "${rule.title}"`} onPress={() => setEditing({ id: rule.id, title: rule.title, description: rule.description ?? "" })}>
                <PenLine size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton side={4} label={`Delete "${rule.title}"`} disabled={busy} onPress={() => confirmDelete(rule)}>
                <Trash2 size={16} color={colors.danger} />
              </IconButton>
            </View>
          ))}
        </View>
      )}
      <Sheet open={editing !== null} onClose={closeSheet} title={editing?.id ? "Edit rule" : "Add a rule"}>
        {editing && (
          <RuleForm
            draft={editing}
            pending={save.isPending}
            error={sheetError.message}
            onCancel={closeSheet}
            onSave={(d) => save.mutate(d, { onSuccess: () => setEditing(null) })}
          />
        )}
      </Sheet>
    </SectionCard>
  );
}

function RuleForm({ draft, pending, error, onSave, onCancel }: { draft: RuleDraft; pending: boolean; error: string | null; onSave: (d: RuleDraft) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(draft.title);
  const [description, setDescription] = useState(draft.description);
  return (
    <>
      <Field label="Title" hint={`${title.length}/${RULE_LIMITS.titleMax}`}>
        <Input value={title} onChangeText={setTitle} placeholder="Be kind" accessibilityLabel="Rule title" maxLength={RULE_LIMITS.titleMax} />
      </Field>
      <Field label="Description (optional)" hint={`${description.length}/${RULE_LIMITS.descriptionMax}`}>
        <Input
          value={description}
          onChangeText={setDescription}
          placeholder="No insults or personal attacks."
          accessibilityLabel="Rule description"
          maxLength={RULE_LIMITS.descriptionMax}
          multiline
          textAlignVertical="top"
          className="h-28 py-3"
        />
      </Field>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button block loading={pending} disabled={!title.trim()} onPress={() => onSave({ id: draft.id, title, description })}>
        {draft.id ? "Save rule" : "Add rule"}
      </Button>
      <Button block variant="ghost" disabled={pending} onPress={onCancel}>
        Cancel
      </Button>
    </>
  );
}

/** 44 high to the touch; `side` is half the space to its neighbours (#385). */
function IconButton({
  label,
  side = 2,
  disabled,
  onPress,
  children,
}: {
  label: string;
  side?: number;
  disabled?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6, left: side, right: side }}
      className={disabled ? "size-8 items-center justify-center rounded-full opacity-30" : "size-8 items-center justify-center rounded-full active:bg-surface-2"}
    >
      {children}
    </Pressable>
  );
}

// ─── Flairs ──────────────────────────────────────────────────────────────────

type FlairDraft = { id: string | null; name: string; colorHex: string };

/**
 * A community's post flairs (#320), like the web's flairs editor: add,
 * rename, recolour, reorder, retire or bring back, delete while no post uses
 * one, and whether new posts need one.
 */
function FlairsSection({ data }: { data: CommunitySettingsResponse }) {
  const name = data.community.name;
  const { colors } = useTheme();
  const [editing, setEditing] = useState<FlairDraft | null>(null);
  const sheetError = useSheetError(editing !== null);
  const closeSheet = () => {
    sheetError.clear();
    setEditing(null);
  };
  const save = useSettingsAction(name, (d: FlairDraft) => {
    const input = { name: d.name.trim(), colorHex: d.colorHex.trim() || null };
    return d.id ? api.communities.settings.editFlair(name, d.id, input) : api.communities.settings.addFlair(name, input);
  }, { sheet: sheetError });
  const setActive = useSettingsAction(name, ({ id, active }: { id: string; active: boolean }) => api.communities.settings.editFlair(name, id, { active }));
  const remove = useSettingsAction(name, (id: string) => api.communities.settings.deleteFlair(name, id));
  const reorder = useSettingsAction(name, (ids: string[]) => api.communities.settings.reorderFlairs(name, ids));
  const setRequired = useSettingsAction(name, (required: boolean) => api.communities.settings.setFlairRequired(name, required));
  const flairs = [...data.flairs].sort((a, b) => a.displayOrder - b.displayOrder);
  const full = flairs.length >= FLAIR_LIMITS.perCommunityMax;
  const hasActive = flairs.some((f) => f.active);
  const busy = save.isPending || setActive.isPending || remove.isPending || reorder.isPending || setRequired.isPending;

  const move = (index: number, by: -1 | 1) => {
    const ids = flairs.map((f) => f.id);
    [ids[index], ids[index + by]] = [ids[index + by]!, ids[index]!];
    reorder.mutate(ids);
  };
  const confirmDelete = (flair: ManagedFlair) =>
    Alert.alert(`Delete "${flair.name}"?`, "No post uses it, so nothing else changes.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(flair.id) },
    ]);

  return (
    <SectionCard
      title="Post flairs"
      description="Labels like Question or Event. Authors pick one when they post, and readers can filter the feed by them."
      icon={Tag}
      action={
        <Button
          size="sm"
          variant="soft"
          icon={Plus}
          disabled={full}
          accessibilityLabel="Add a flair"
          onPress={() => setEditing({ id: null, name: "", colorHex: "" })}
        >
          Add
        </Button>
      }
    >
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text className="font-body-semibold text-sm text-fg">Required</Text>
          <Text className="font-body text-xs text-fg-subtle">New posts must have a flair.</Text>
        </View>
        <Switch
          accessibilityLabel="Require a flair on new posts"
          value={data.flairRequired}
          disabled={busy || (!data.flairRequired && !hasActive)}
          onValueChange={(v) => setRequired.mutate(v)}
          trackColor={{ true: colors.tint, false: colors["line-strong"] }}
        />
      </View>
      {full && (
        <Text variant="small">
          This community has {FLAIR_LIMITS.perCommunityMax} flairs, the most it can have. Delete one you no longer use to add another.
        </Text>
      )}
      <Text variant="label">
        Flairs · {flairs.length}/{FLAIR_LIMITS.perCommunityMax}
      </Text>
      {flairs.length === 0 ? (
        <Text variant="small">No flairs yet. Add the first one.</Text>
      ) : (
        <View className="gap-3">
          {flairs.map((flair, i) => (
            <View key={flair.id} className="flex-row items-center gap-1">
              <View className={flair.active ? "min-w-0 flex-1 gap-1" : "min-w-0 flex-1 gap-1 opacity-60"}>
                <Chip label={flair.name} tone="tint" color={flair.colorHex} />
                <Text className="font-body text-xs text-fg-subtle">
                  {flair.postCount === 1 ? "1 post" : `${flair.postCount} posts`}
                  {!flair.active && " · retired"}
                </Text>
              </View>
              <IconButton label={`Move "${flair.name}" up`} disabled={i === 0 || busy} onPress={() => move(i, -1)}>
                <ArrowUp size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton label={`Move "${flair.name}" down`} disabled={i === flairs.length - 1 || busy} onPress={() => move(i, 1)}>
                <ArrowDown size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton label={`Edit "${flair.name}"`} disabled={busy} onPress={() => setEditing({ id: flair.id, name: flair.name, colorHex: flair.colorHex ?? "" })}>
                <PenLine size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton
                label={flair.active ? `Retire "${flair.name}"` : `Bring back "${flair.name}"`}
                disabled={busy}
                onPress={() => setActive.mutate({ id: flair.id, active: !flair.active })}
              >
                {flair.active ? <Archive size={16} color={colors["fg-muted"]} /> : <ArchiveRestore size={16} color={colors["fg-muted"]} />}
              </IconButton>
              {flair.postCount === 0 && (
                <IconButton label={`Delete "${flair.name}"`} disabled={busy} onPress={() => confirmDelete(flair)}>
                  <Trash2 size={16} color={colors.danger} />
                </IconButton>
              )}
            </View>
          ))}
        </View>
      )}
      <Sheet open={editing !== null} onClose={closeSheet} title={editing?.id ? "Edit flair" : "Add a flair"}>
        {editing && (
          <FlairForm
            draft={editing}
            pending={save.isPending}
            error={sheetError.message}
            onCancel={closeSheet}
            onSave={(d) => save.mutate(d, { onSuccess: () => setEditing(null) })}
          />
        )}
      </Sheet>
    </SectionCard>
  );
}

/** Name and colour of a new flair, or of one being edited, with a preview. */
function FlairForm({ draft, pending, error, onSave, onCancel }: { draft: FlairDraft; pending: boolean; error: string | null; onSave: (d: FlairDraft) => void; onCancel: () => void }) {
  const [flairName, setFlairName] = useState(draft.name);
  const [color, setColor] = useState(draft.colorHex);
  const colorOk = color.trim() === "" || isHexColor(color.trim());
  return (
    <>
      <Field label="Name" hint={`${flairName.length}/${FLAIR_LIMITS.nameMax}`}>
        <Input value={flairName} onChangeText={setFlairName} placeholder="Question" accessibilityLabel="Flair name" maxLength={FLAIR_LIMITS.nameMax} />
      </Field>
      <Field label="Colour">
        <FlairColorField value={color} onChange={setColor} disabled={pending} />
      </Field>
      <View className="flex-row items-center gap-2">
        <Text variant="small">Preview</Text>
        <Chip label={flairName.trim() || "Flair"} tone="tint" color={isHexColor(color.trim()) ? color.trim() : null} />
      </View>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button block loading={pending} disabled={!flairName.trim() || !colorOk} onPress={() => onSave({ id: draft.id, name: flairName, colorHex: color })}>
        {draft.id ? "Save flair" : "Add flair"}
      </Button>
      <Button block variant="ghost" disabled={pending} onPress={onCancel}>
        Cancel
      </Button>
    </>
  );
}

// ─── Team ────────────────────────────────────────────────────────────────────

const PERMS: { key: keyof ModeratorPermissionSet; label: string; hint: string }[] = [
  { key: "canManagePosts", label: "Posts", hint: "Pin, remove, events" },
  { key: "canRestrictUsers", label: "Members", hint: "Mute and ban" },
  { key: "canManageSettings", label: "Rules", hint: "Edit community rules" },
];

function PermissionSwitches({ value, disabled, onChange, who }: { value: ModeratorPermissionSet; disabled?: boolean; onChange: (change: Partial<ModeratorPermissionSet>) => void; who: string }) {
  const { colors } = useTheme();
  return (
    <View className="gap-1">
      {PERMS.map(({ key, label, hint }) => (
        <View key={key} className="flex-row items-center gap-3 py-1">
          <View className="flex-1">
            <Text className="font-body-semibold text-sm text-fg">{label}</Text>
            <Text className="font-body text-xs text-fg-subtle">{hint}</Text>
          </View>
          <Switch
            accessibilityLabel={`${label} permission for ${who}`}
            value={value[key]}
            disabled={disabled}
            onValueChange={(v) => onChange({ [key]: v })}
            trackColor={{ true: colors.tint, false: colors["line-strong"] }}
          />
        </View>
      ))}
    </View>
  );
}

function TeamSection({ data }: { data: CommunitySettingsResponse }) {
  const name = data.community.name;
  const [username, setUsername] = useState("");
  const [perms, setPerms] = useState<ModeratorPermissionSet>({ canManagePosts: true, canRestrictUsers: false, canManageSettings: false });
  const add = useSettingsAction(name, () => api.communities.settings.addModerator(name, username.trim(), perms));
  const update = useSettingsAction(name, ({ userId, p }: { userId: string; p: Partial<ModeratorPermissionSet> }) => api.communities.settings.setPermissions(name, userId, p));
  const remove = useSettingsAction(name, (userId: string) => api.communities.settings.removeModerator(name, userId));
  const handle = (m: TeamModerator) => (m.username ? `u/${m.username}` : "this moderator");

  const confirmRemove = (m: TeamModerator) =>
    Alert.alert(`Remove ${handle(m)} from the team?`, "They stay a member, but lose every moderator permission.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => remove.mutate(m.userId) },
    ]);

  return (
    <SectionCard title="Moderator team" icon={Users}>
      <Text variant="small">Choose what each moderator can do. The owner always has every permission.</Text>
      <View className="gap-3">
        {data.moderators.map((m) => (
          <View key={m.userId} className="gap-2 rounded-card border border-line p-3">
            <View className="flex-row items-center gap-3">
              <Avatar name={m.username ?? "?"} uri={m.image} size="sm" />
              <View className="flex-1 items-start gap-1">
                <Text numberOfLines={1} className="font-body-semibold text-[15px] text-fg">
                  {handle(m)}
                </Text>
                {m.isLeaving && <Chip label={ACCOUNT_BEING_DELETED_LABEL} />}
              </View>
              {m.isOwner ? (
                <Chip tone="warning" icon={Crown} label="Owner" />
              ) : (
                <Button size="sm" variant="ghost" disabled={remove.isPending} onPress={() => confirmRemove(m)} accessibilityLabel={`Remove ${handle(m)}`}>
                  Remove
                </Button>
              )}
            </View>
            {!m.isOwner && (
              <PermissionSwitches who={handle(m)} value={m} disabled={update.isPending} onChange={(p) => update.mutate({ userId: m.userId, p })} />
            )}
          </View>
        ))}
      </View>
      <View className="gap-3 border-t border-line pt-4">
        <Field label={`Add a moderator (they need to have joined c/${name})`}>
          <Input value={username} onChangeText={setUsername} placeholder="username" accessibilityLabel="New moderator's username" autoCapitalize="none" autoCorrect={false} />
        </Field>
        <PermissionSwitches who="the new moderator" value={perms} onChange={(change) => setPerms((p) => ({ ...p, ...change }))} />
        <Button icon={ShieldPlus} loading={add.isPending} disabled={!username.trim()} onPress={() => add.mutate(undefined, { onSuccess: () => setUsername("") })}>
          Add moderator
        </Button>
      </View>
    </SectionCard>
  );
}

// ─── Status ──────────────────────────────────────────────────────────────────

function StatusSection({ data }: { data: CommunitySettingsResponse }) {
  const { name, isClosed: closed, closedByPlatform = false, platformCloseReason } = data.community;
  const canReopen = data.permissions.canReopen ?? true;
  // A global moderator closes for AreSocial, except in their own community (#408).
  const forPlatform = governsForPlatform(data.permissions);
  const [reason, setReason] = useState("");
  const setClosed = useSettingsAction(name, (close: boolean) => api.communities.settings.setClosed(name, close, close ? reason.trim() || undefined : undefined), {
    listed: true,
  });

  const confirmClose = () =>
    Alert.alert(
      `Close c/${name}?`,
      forPlatform ? COMMUNITY_CLOSURE.effect : "It stays readable, but nobody can post, comment, vote or join until you reopen it.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Close", style: "destructive", onPress: () => setClosed.mutate(true, { onSuccess: () => setReason("") }) },
      ]
    );

  return (
    <SectionCard
      title="Community status"
      icon={closed ? DoorClosed : DoorOpen}
      action={<Chip tone={closed ? "danger" : "success"} label={closed ? closedLabel(data.community) : "Open"} />}
    >
      <Text variant="small">Closed communities stay readable, but nobody can post or join.</Text>
      {closed && closedByPlatform && (
        <InlineAlert tone="tint">{`${COMMUNITY_CLOSURE.byPlatform}${platformCloseReason ? ` Reason: ${platformCloseReason}` : ""}`}</InlineAlert>
      )}
      {closed && canReopen && (
        <Button icon={DoorOpen} loading={setClosed.isPending} onPress={() => setClosed.mutate(false)}>
          Reopen community
        </Button>
      )}
      {(!closed || (forPlatform && !closedByPlatform)) && (
        <>
          {forPlatform && <Text variant="small">{closed ? COMMUNITY_CLOSURE.ownerCanReopen : COMMUNITY_CLOSURE.effect}</Text>}
          <Input
            value={reason}
            onChangeText={setReason}
            placeholder={forPlatform ? COMMUNITY_CLOSURE.reasonLabel : "Reason for closing (optional)"}
            accessibilityLabel={forPlatform ? COMMUNITY_CLOSURE.reasonLabel : "Reason for closing"}
            maxLength={MOD_REASON_MAX}
          />
          <Button
            variant="outline"
            icon={DoorClosed}
            loading={setClosed.isPending}
            disabled={forPlatform && !reason.trim()}
            onPress={confirmClose}
          >
            {closed ? "Close for AreSocial" : "Close community"}
          </Button>
        </>
      )}
    </SectionCard>
  );
}

function DangerZone({ data }: { data: CommunitySettingsResponse }) {
  const name = data.community.name;
  const [newOwner, setNewOwner] = useState("");
  const [typed, setTyped] = useState("");
  const transfer = useSettingsAction(name, (username: string) => api.communities.settings.transfer(name, username), { listed: true });
  const remove = useSettingsAction(name, () => api.communities.settings.delete(name, typed), { listed: true });
  const target = newOwner.trim().replace(/^@|^u\//, "");

  const confirmTransfer = () =>
    Alert.alert(`Give c/${name} to u/${target}?`, "They get every permission, and you lose owner-only powers like deleting the community.", [
      { text: "Cancel", style: "cancel" },
      { text: "Transfer", style: "destructive", onPress: () => transfer.mutate(target, { onSuccess: () => setNewOwner("") }) },
    ]);

  return (
    <SectionCard title="Danger zone" icon={TriangleAlert}>
      <Text variant="small">Only the owner can do these.</Text>
      <View className="gap-2">
        <Text variant="label">Transfer ownership</Text>
        <Text variant="small">Hand c/{name} to another member.</Text>
        <Input value={newOwner} onChangeText={setNewOwner} placeholder="username" accessibilityLabel="New owner's username" autoCapitalize="none" autoCorrect={false} />
        <Button variant="outline" icon={Crown} loading={transfer.isPending} disabled={!target} onPress={confirmTransfer}>
          Transfer
        </Button>
      </View>
      <View className="gap-2 border-t border-line pt-4">
        <Text className="font-body-semibold text-sm text-danger">Delete community</Text>
        <Text variant="small">
          {COMMUNITY_DELETION.effect} {COMMUNITY_DELETION.undo}
        </Text>
        {!data.community.isClosed && <Text variant="small">{COMMUNITY_DELETION.alternative}</Text>}
        <Text variant="small">
          Type <Text className="font-body-bold text-sm text-fg">{name}</Text> to confirm.
        </Text>
        <Input value={typed} onChangeText={setTyped} placeholder={name} accessibilityLabel={`Type ${name} to confirm`} autoCapitalize="none" autoCorrect={false} />
        <Button
          variant="danger"
          icon={Trash2}
          loading={remove.isPending}
          disabled={typed !== name}
          onPress={() => remove.mutate(undefined, { onSuccess: () => router.replace("/communities") })}
        >
          Delete community
        </Button>
      </View>
    </SectionCard>
  );
}

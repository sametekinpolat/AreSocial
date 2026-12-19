import { useState } from "react";
import { Alert, Pressable, Switch, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { SignInRequired } from "@/components/auth/sign-in-required";
import {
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
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react-native";
import type { CommunityRule, CommunitySettingsResponse, ModeratorPermissionSet, TeamModerator } from "@aresocial/shared/api";
import { Avatar, Button, Chip, EmptyState, Field, Input, Screen, SectionCard, Sheet, Skeleton, Text } from "@/components/ui";
import { useCommunitySettings, useSettingsAction } from "@/hooks/use-community-settings";
import { api } from "@/lib/api";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { CommunityTheme, useTheme } from "@/theme/theme-provider";

/**
 * Community settings (#271), the web's Rules and Team & community tabs on a
 * phone: rules (add, edit, reorder, delete), the moderator team with each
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
  const save = useSettingsAction(name, (d: RuleDraft) => {
    const input = { title: d.title.trim(), description: d.description.trim() || undefined };
    return d.id ? api.communities.settings.editRule(name, d.id, { ...input, description: input.description ?? null }) : api.communities.settings.addRule(name, input);
  });
  const remove = useSettingsAction(name, (id: string) => api.communities.settings.deleteRule(name, id));
  const reorder = useSettingsAction(name, (ids: string[]) => api.communities.settings.reorderRules(name, ids));
  const rules = [...data.rules].sort((a, b) => a.displayOrder - b.displayOrder);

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
        <Button size="sm" variant="soft" icon={Plus} onPress={() => setEditing({ id: null, title: "", description: "" })}>
          Add
        </Button>
      }
    >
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
              <IconButton label={`Move "${rule.title}" up`} disabled={i === 0 || reorder.isPending} onPress={() => move(i, -1)}>
                <ArrowUp size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton label={`Move "${rule.title}" down`} disabled={i === rules.length - 1 || reorder.isPending} onPress={() => move(i, 1)}>
                <ArrowDown size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton label={`Edit "${rule.title}"`} onPress={() => setEditing({ id: rule.id, title: rule.title, description: rule.description ?? "" })}>
                <PenLine size={16} color={colors["fg-muted"]} />
              </IconButton>
              <IconButton label={`Delete "${rule.title}"`} disabled={remove.isPending} onPress={() => confirmDelete(rule)}>
                <Trash2 size={16} color={colors.danger} />
              </IconButton>
            </View>
          ))}
        </View>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? "Edit rule" : "Add a rule"}>
        {editing && (
          <RuleForm
            draft={editing}
            pending={save.isPending}
            onCancel={() => setEditing(null)}
            onSave={(d) => save.mutate(d, { onSuccess: () => setEditing(null) })}
          />
        )}
      </Sheet>
    </SectionCard>
  );
}

function RuleForm({ draft, pending, onSave, onCancel }: { draft: RuleDraft; pending: boolean; onSave: (d: RuleDraft) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(draft.title);
  const [description, setDescription] = useState(draft.description);
  return (
    <>
      <Field label="Title">
        <Input value={title} onChangeText={setTitle} placeholder="Be kind" accessibilityLabel="Rule title" maxLength={100} />
      </Field>
      <Field label="Description (optional)">
        <Input
          value={description}
          onChangeText={setDescription}
          placeholder="No insults or personal attacks."
          accessibilityLabel="Rule description"
          maxLength={500}
          multiline
        />
      </Field>
      <Button block loading={pending} disabled={!title.trim()} onPress={() => onSave({ id: draft.id, title, description })}>
        {draft.id ? "Save rule" : "Add rule"}
      </Button>
      <Button block variant="ghost" disabled={pending} onPress={onCancel}>
        Cancel
      </Button>
    </>
  );
}

function IconButton({ label, disabled, onPress, children }: { label: string; disabled?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      className={disabled ? "size-8 items-center justify-center rounded-full opacity-30" : "size-8 items-center justify-center rounded-full active:bg-surface-2"}
    >
      {children}
    </Pressable>
  );
}

// ─── Team ────────────────────────────────────────────────────────────────────

const PERMS: { key: keyof ModeratorPermissionSet; label: string; hint: string }[] = [
  { key: "canManagePosts", label: "Posts", hint: "Pin, remove, events" },
  { key: "canRestrictUsers", label: "Members", hint: "Mute and ban" },
  { key: "canManageSettings", label: "Rules", hint: "Edit community rules" },
];

function PermissionSwitches({ value, disabled, onChange, who }: { value: ModeratorPermissionSet; disabled?: boolean; onChange: (v: ModeratorPermissionSet) => void; who: string }) {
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
            onValueChange={(v) => onChange({ ...value, [key]: v })}
            trackColor={{ true: colors.tint, false: colors["line-strong"] }}
          />
        </View>
      ))}
    </View>
  );
}

const permsOf = (m: TeamModerator): ModeratorPermissionSet => ({
  canManagePosts: m.canManagePosts,
  canRestrictUsers: m.canRestrictUsers,
  canManageSettings: m.canManageSettings,
});

function TeamSection({ data }: { data: CommunitySettingsResponse }) {
  const name = data.community.name;
  const [username, setUsername] = useState("");
  const [perms, setPerms] = useState<ModeratorPermissionSet>({ canManagePosts: true, canRestrictUsers: false, canManageSettings: false });
  const add = useSettingsAction(name, () => api.communities.settings.addModerator(name, username.trim(), perms));
  const update = useSettingsAction(name, ({ userId, p }: { userId: string; p: ModeratorPermissionSet }) => api.communities.settings.setPermissions(name, userId, p));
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
              <Text numberOfLines={1} className="flex-1 font-body-semibold text-[15px] text-fg">
                {handle(m)}
              </Text>
              {m.isOwner ? (
                <Chip tone="warning" icon={Crown} label="Owner" />
              ) : (
                <Button size="sm" variant="ghost" disabled={remove.isPending} onPress={() => confirmRemove(m)} accessibilityLabel={`Remove ${handle(m)}`}>
                  Remove
                </Button>
              )}
            </View>
            {!m.isOwner && (
              <PermissionSwitches who={handle(m)} value={permsOf(m)} disabled={update.isPending} onChange={(p) => update.mutate({ userId: m.userId, p })} />
            )}
          </View>
        ))}
      </View>
      <View className="gap-3 border-t border-line pt-4">
        <Field label={`Add a moderator (they need to have joined c/${name})`}>
          <Input value={username} onChangeText={setUsername} placeholder="username" accessibilityLabel="New moderator's username" autoCapitalize="none" autoCorrect={false} />
        </Field>
        <PermissionSwitches who="the new moderator" value={perms} onChange={setPerms} />
        <Button icon={ShieldPlus} loading={add.isPending} disabled={!username.trim()} onPress={() => add.mutate(undefined, { onSuccess: () => setUsername("") })}>
          Add moderator
        </Button>
      </View>
    </SectionCard>
  );
}

// ─── Status ──────────────────────────────────────────────────────────────────

function StatusSection({ data }: { data: CommunitySettingsResponse }) {
  const name = data.community.name;
  const closed = data.community.isClosed;
  const [reason, setReason] = useState("");
  const setClosed = useSettingsAction(name, (close: boolean) => api.communities.settings.setClosed(name, close, close ? reason.trim() || undefined : undefined));

  const confirmClose = () =>
    Alert.alert(`Close c/${name}?`, "It stays readable, but nobody can post, comment, vote or join until you reopen it.", [
      { text: "Cancel", style: "cancel" },
      { text: "Close", style: "destructive", onPress: () => setClosed.mutate(true) },
    ]);

  return (
    <SectionCard
      title="Community status"
      icon={closed ? DoorClosed : DoorOpen}
      action={<Chip tone={closed ? "danger" : "success"} label={closed ? "Closed" : "Open"} />}
    >
      <Text variant="small">Closed communities stay readable, but nobody can post or join.</Text>
      {closed ? (
        <Button icon={DoorOpen} loading={setClosed.isPending} onPress={() => setClosed.mutate(false)}>
          Reopen community
        </Button>
      ) : (
        <>
          <Input value={reason} onChangeText={setReason} placeholder="Reason for closing (optional)" accessibilityLabel="Reason for closing" maxLength={500} />
          <Button variant="outline" icon={DoorClosed} loading={setClosed.isPending} onPress={confirmClose}>
            Close community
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
  const transfer = useSettingsAction(name, (username: string) => api.communities.settings.transfer(name, username));
  const remove = useSettingsAction(name, () => api.communities.settings.delete(name, typed));
  const target = newOwner.trim().replace(/^@|^u\//, "");

  const confirmTransfer = () =>
    Alert.alert(`Give c/${name} to u/${target}?`, "They get every permission, and you lose owner-only powers like deleting the community.", [
      { text: "Cancel", style: "cancel" },
      { text: "Transfer", style: "destructive", onPress: () => transfer.mutate(target, { onSuccess: () => setNewOwner("") }) },
    ]);

  return (
    <SectionCard title="Danger zone" icon={TriangleAlert}>
      <Text variant="small">{"These can't be undone."}</Text>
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
          Deletes c/{name} with all its posts, comments and events. Type <Text className="font-body-bold text-sm text-fg">{name}</Text> to confirm.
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

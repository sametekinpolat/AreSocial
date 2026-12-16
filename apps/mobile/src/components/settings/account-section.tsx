import { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { ExternalLink, GraduationCap, KeyRound, LogOut, Mail, MailCheck, Monitor, Smartphone, Trash2 } from "lucide-react-native";
import type { MySettingsResponse, StaffVerificationResponse } from "@aresocial/shared/api";
import { BADGE_LIMITS } from "@aresocial/shared/badges";
import { formatRelativeDate } from "@aresocial/shared/format";
import { sessionOrigin, type DeviceSession } from "@aresocial/shared/sessions";
import { Button, Chip, Field, InlineAlert, Input, SectionCard, Skeleton, Text, useToast } from "@/components/ui";
import { useDevices, useEmailChange, useSignOutDevices, useStaffActions, useStaffVerification } from "@/hooks/use-settings";
import { errorMessage } from "@/lib/errors";
import { openLink, siteUrl } from "@/lib/links";
import { useTheme } from "@/theme/theme-provider";

/** Settings → Account (#269): email, password, devices, university staff title, delete account. */
export function AccountSection({ settings }: { settings: MySettingsResponse }) {
  const { colors } = useTheme();
  return (
    <>
      <EmailCard email={settings.email} verified={settings.emailVerified} pending={settings.pendingEmail} />
      <SectionCard
        icon={KeyRound}
        title="Password"
        description={
          settings.hasPassword
            ? "Changing your password signs out every other device, this phone included. Change it on the website, where that browser stays signed in."
            : "Your account signs in with a linked account. You can add a password on the website."
        }
      >
        <View className="flex-row justify-end">
          <Button size="sm" variant="outline" icon={ExternalLink} onPress={() => void openLink(siteUrl("/settings/account"), colors)}>
            Open on the web
          </Button>
        </View>
      </SectionCard>
      <DevicesCard />
      <StaffCard />
      <SectionCard icon={Trash2} title="Delete account" description="Schedule your account for deletion. You have 30 days to change your mind.">
        <View className="flex-row justify-end">
          <Button size="sm" variant="danger" onPress={() => router.push("/delete-account")}>
            Delete account
          </Button>
        </View>
      </SectionCard>
    </>
  );
}

/* ── Email ───────────────────────────────────────────────────────────────── */

function EmailCard({ email, verified, pending }: { email: string | null; verified: boolean; pending: string | null }) {
  const { request, cancel } = useEmailChange();
  const toast = useToast();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const busy = request.isPending || cancel.isPending;

  function submit() {
    if (!value.trim() || busy) return;
    request.mutate(value.trim(), {
      onSuccess: (result) => {
        setError(null);
        setValue("");
        toast(result.message, "success");
      },
      onError: (e) => setError(errorMessage(e)),
    });
  }

  return (
    <SectionCard icon={Mail} title="Email" description="Where we send sign-in and account emails.">
      <View className="flex-row items-center justify-between gap-2 rounded-control bg-surface-2 px-3 py-2.5">
        <Text variant="label" numberOfLines={1} className="shrink">
          {email ?? "No email"}
        </Text>
        {email && <Chip label={verified ? "Verified" : "Not verified"} tone={verified ? "success" : "warning"} />}
      </View>
      {pending && (
        <View className="gap-2">
          <InlineAlert tone="tint">{`Check ${pending} for a confirmation link. Your current email keeps working until you open it.`}</InlineAlert>
          <View className="flex-row justify-end">
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onPress={() => cancel.mutate(undefined, { onSuccess: (r) => toast(r.message, "success"), onError: (e) => toast(errorMessage(e), "danger") })}
            >
              Cancel change
            </Button>
          </View>
        </View>
      )}
      <Field
        label={pending ? "Use a different email" : "New email"}
        nativeID="new-email-label"
        error={error}
        hint="We'll send a link to the new address. Nothing changes until you open it."
      >
        <Input
          accessibilityLabelledBy="new-email-label"
          accessibilityLabel={pending ? "Use a different email" : "New email"}
          value={value}
          onChangeText={(text) => {
            setValue(text);
            setError(null);
          }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={submit}
          editable={!busy}
        />
      </Field>
      <View className="flex-row justify-end">
        <Button size="sm" icon={MailCheck} loading={request.isPending} disabled={!value.trim() || busy} onPress={submit}>
          Send link
        </Button>
      </View>
    </SectionCard>
  );
}

/* ── University staff (#138) ─────────────────────────────────────────────── */

const STAFF_DESCRIPTION = "Show students that you work at the university. Your staff email is never shown publicly.";

function StaffCard() {
  const state = useStaffVerification();
  return (
    <SectionCard icon={GraduationCap} title="University staff" description={STAFF_DESCRIPTION}>
      {state.data ? (
        <StaffBody state={state.data} />
      ) : state.isPending ? (
        <Skeleton className="h-24 w-full rounded-card" />
      ) : (
        <InlineAlert tone="danger">{errorMessage(state.error)}</InlineAlert>
      )}
    </SectionCard>
  );
}

type Title = StaffVerificationResponse["titles"][number] & { id: string };

function TitlePicker({ titles, value, onChange, label }: { titles: Title[]; value: string | null; onChange(id: string): void; label: string }) {
  return (
    <View className="gap-1.5">
      <Text variant="label">{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row flex-wrap gap-2">
        {titles.map((t) => (
          <Chip key={t.id} label={t.name} selected={t.id === value} onPress={() => onChange(t.id)} />
        ))}
      </View>
    </View>
  );
}

function StaffBody({ state }: { state: StaffVerificationResponse }) {
  const titles = state.titles.filter((t): t is Title => t.id !== null);
  if (state.current) return <ChangeTitle current={state.current} titles={titles} />;
  if (!state.enabled) {
    return (
      <Text variant="small">
        {"Staff verification isn't available right now. If you work at the university, ask a moderator to add your title."}
      </Text>
    );
  }
  if (!titles.length) return <Text variant="small">There are no staff titles to choose from yet.</Text>;
  return <VerifyForm state={state} titles={titles} />;
}

function VerifyForm({ state, titles }: { state: StaffVerificationResponse; titles: Title[] }) {
  const { verify, cancel } = useStaffActions();
  const toast = useToast();
  const [badgeId, setBadgeId] = useState<string | null>(state.pending?.badgeId ?? null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const domains = state.domains.map((d) => `@${d}`).join(", ");
  const busy = verify.isPending || cancel.isPending;

  function submit() {
    if (!badgeId) return setError("Pick your title.");
    verify.mutate(
      { badgeId, email: email.trim() },
      {
        onSuccess: (result) => {
          setError(null);
          setEmail("");
          toast(result.message, "success");
        },
        onError: (e) => setError(errorMessage(e)),
      }
    );
  }

  return (
    <View className="gap-4">
      {state.pending && (
        <View className="gap-2">
          <InlineAlert tone="tint">{`Check ${state.pending.email} for a confirmation link. Your title shows once you open it.`}</InlineAlert>
          <View className="flex-row justify-end">
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onPress={() => cancel.mutate(undefined, { onSuccess: (r) => toast(r.message, "success"), onError: (e) => toast(errorMessage(e), "danger") })}
            >
              Cancel request
            </Button>
          </View>
        </View>
      )}
      <TitlePicker titles={titles} value={badgeId} onChange={setBadgeId} label="Your title" />
      <Field
        label={state.pending ? "Use a different staff email" : "Staff email"}
        nativeID="staff-email-label"
        error={error}
        hint={`Use your university address (${domains}). If it's your verified account email, your title shows right away.`}
      >
        <Input
          accessibilityLabelledBy="staff-email-label"
          accessibilityLabel="Staff email"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setError(null);
          }}
          placeholder={`name${state.domains[0] ? `@${state.domains[0]}` : "@university.edu"}`}
          maxLength={BADGE_LIMITS.staffEmailMax}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
        />
      </Field>
      <View className="flex-row justify-end">
        <Button size="sm" icon={MailCheck} loading={verify.isPending} disabled={!email.trim() || !badgeId || busy} onPress={submit}>
          Verify
        </Button>
      </View>
    </View>
  );
}

function ChangeTitle({ current, titles }: { current: NonNullable<StaffVerificationResponse["current"]>; titles: Title[] }) {
  const { changeTitle } = useStaffActions();
  const toast = useToast();
  const [badgeId, setBadgeId] = useState<string | null>(current.id);
  const choices = !current.id || titles.some((t) => t.id === current.id) ? titles : [{ ...current, id: current.id }, ...titles];

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5">
        <Text variant="label">Your title</Text>
        <Chip label={current.name} tone="tint" icon={GraduationCap} />
      </View>
      {current.selfVerified ? (
        <>
          <TitlePicker titles={choices} value={badgeId} onChange={setBadgeId} label="Change your title" />
          <View className="flex-row justify-end">
            <Button
              size="sm"
              loading={changeTitle.isPending}
              disabled={changeTitle.isPending || !badgeId || badgeId === current.id}
              onPress={() =>
                badgeId &&
                changeTitle.mutate(badgeId, { onSuccess: (r) => toast(r.message, "success"), onError: (e) => toast(errorMessage(e), "danger") })
              }
            >
              Save title
            </Button>
          </View>
        </>
      ) : (
        <Text variant="small">A moderator gave you this title. Ask a moderator if it needs to change.</Text>
      )}
      <Text variant="small">Only moderators can remove a staff title.</Text>
    </View>
  );
}

/* ── Devices (#266) ──────────────────────────────────────────────────────── */

const DEVICES_DESCRIPTION =
  "Browsers and phones signed in to your account. Locations are approximate and come from the IP address. If you don't recognise one, sign it out and change your password.";

function DevicesCard() {
  const devices = useDevices();
  const { one, others } = useSignOutDevices();
  const toast = useToast();
  const list = devices.data?.sessions ?? [];
  const otherCount = list.filter((d) => !d.current).length;
  const busy = one.isPending || others.isPending;

  function signOut(device: DeviceSession) {
    Alert.alert(`Sign out ${device.label}?`, "It will need to sign in again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () =>
          one.mutate(device, { onSuccess: () => toast("Signed out.", "success"), onError: (e) => toast(errorMessage(e), "danger") }),
      },
    ]);
  }

  function signOutAll() {
    Alert.alert("Sign out all other devices?", "Every other browser and phone will need to sign in again. This phone stays signed in.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out all",
        style: "destructive",
        onPress: () =>
          others.mutate(undefined, { onSuccess: () => toast("Signed out everywhere else.", "success"), onError: (e) => toast(errorMessage(e), "danger") }),
      },
    ]);
  }

  return (
    <SectionCard
      icon={Smartphone}
      title="Devices"
      description={DEVICES_DESCRIPTION}
      action={
        otherCount > 0 ? (
          <Button size="sm" variant="ghost" icon={LogOut} disabled={busy} onPress={signOutAll}>
            Sign out all
          </Button>
        ) : undefined
      }
    >
      {devices.data ? (
        list.length === 0 ? (
          <Text variant="small">Nothing else is signed in.</Text>
        ) : (
          list.map((device) => <DeviceRow key={`${device.kind}:${device.id}`} device={device} busy={busy} onSignOut={() => signOut(device)} />)
        )
      ) : devices.isPending ? (
        <Skeleton className="h-16 w-full rounded-card" />
      ) : (
        <InlineAlert tone="danger">{errorMessage(devices.error)}</InlineAlert>
      )}
    </SectionCard>
  );
}

function DeviceRow({ device, busy, onSignOut }: { device: DeviceSession; busy: boolean; onSignOut(): void }) {
  const { colors } = useTheme();
  const Icon = device.kind === "web" ? Monitor : Smartphone;
  return (
    <View className="flex-row items-center gap-3">
      <View className="size-9 items-center justify-center rounded-control bg-surface-2">
        <Icon size={16} color={colors["fg-muted"]} />
      </View>
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text variant="label" numberOfLines={1} className="shrink">
            {device.label}
          </Text>
          {device.current && <Chip label="This device" />}
        </View>
        <Text variant="small" numberOfLines={1}>
          {`${device.kind === "mobile" && device.platform ? `${device.platform} · ` : ""}active ${formatRelativeDate(device.lastUsedAt)} · signed in ${formatRelativeDate(device.createdAt)}`}
        </Text>
        <Text variant="small" numberOfLines={1}>
          {sessionOrigin(device)}
        </Text>
      </View>
      {!device.current && (
        <Button size="sm" variant="ghost" icon={LogOut} disabled={busy} onPress={onSignOut} accessibilityLabel={`Sign out ${device.label}`}>
          Sign out
        </Button>
      )}
    </View>
  );
}

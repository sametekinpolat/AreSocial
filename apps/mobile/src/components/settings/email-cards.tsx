import { useState } from "react";
import { View } from "react-native";
import { GraduationCap, Mail, MailCheck } from "lucide-react-native";
import type { AddressChangeInput } from "@aresocial/shared/client";
import { SET_PASSWORD_FIRST } from "@aresocial/shared/two-factor";
import { universityEmailMessage } from "@aresocial/shared/university";
import { Button, Chip, Field, InlineAlert, Input, SectionCard, Skeleton, Text, useToast } from "@/components/ui";
import { useAppConfig } from "@/hooks/use-app-config";
import { useEmailActions, useEmailAddresses } from "@/hooks/use-settings";
import { useTwoFactorStatus } from "@/hooks/use-two-factor";
import { errorMessage } from "@/lib/errors";
import { IdentityProofFields, useIdentityProof } from "./identity-proof";

/**
 * Settings → Account (#274): the contact email (sign-in, resets, security
 * emails) and the university email (membership proof), like the web's two
 * cards. `contactVerified` comes from the settings response.
 */
export function EmailCards({ contactVerified, hasPassword }: { contactVerified: boolean; hasPassword: boolean }) {
  const addresses = useEmailAddresses();
  const a = addresses.data;
  if (!a) {
    return addresses.isError ? (
      <View className="gap-3">
        <InlineAlert tone="danger">{errorMessage(addresses.error)}</InlineAlert>
        <Button size="sm" variant="soft" onPress={() => void addresses.refetch()}>
          Try again
        </Button>
      </View>
    ) : (
      <>
        <Skeleton className="h-44 w-full rounded-card" />
        <Skeleton className="h-36 w-full rounded-card" />
      </>
    );
  }
  return (
    <>
      <ContactEmailCard
        email={a.email}
        verified={contactVerified}
        pending={a.pendingEmail}
        universityEmail={a.universityEmail}
        canUseUniversity={!!a.universityEmail && a.universityEmailVerified && !a.contactIsUniversity}
        contactIsUniversity={a.contactIsUniversity}
        onlyUniversityEmail={a.onlyUniversityEmail}
        hasPassword={hasPassword}
      />
      <UniversityEmailCard email={a.universityEmail} verified={a.universityEmailVerified} pending={a.pendingUniversityEmail} hasPassword={hasPassword} />
    </>
  );
}

function AddressRow({ email, chips }: { email: string | null; chips: React.ReactNode }) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-control bg-surface-2 px-3 py-2.5">
      <Text variant="label" numberOfLines={1} className="shrink">
        {email ?? "No email"}
      </Text>
      <View className="flex-row gap-1.5">{chips}</View>
    </View>
  );
}

function PendingNotice({ message, busy, onCancel }: { message: string; busy: boolean; onCancel: () => void }) {
  return (
    <View className="gap-2">
      <InlineAlert tone="tint">{message}</InlineAlert>
      <View className="flex-row justify-end">
        <Button size="sm" variant="ghost" disabled={busy} onPress={onCancel}>
          Cancel change
        </Button>
      </View>
    </View>
  );
}

/**
 * A field and "Send link", shared by both cards. Once an address is typed it
 * asks for the password, and a code when 2FA is on (#394).
 */
function LinkForm({
  label,
  nativeID,
  hint,
  placeholder,
  busy,
  sending,
  hasPassword,
  onSend,
  onCancel,
}: {
  label: string;
  nativeID: string;
  hint: string;
  placeholder: string;
  busy: boolean;
  sending: boolean;
  hasPassword: boolean;
  onSend: (input: AddressChangeInput, done: (error: string | null) => void) => void;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const twoFactor = useTwoFactorStatus();
  const methods = twoFactor.data?.methods.map((m) => m.method) ?? [];
  const proof = useIdentityProof(methods);
  const ready = value.trim() !== "" && proof.ready && !twoFactor.isPending && !busy;
  if (!hasPassword) return <InlineAlert tone="tint">{SET_PASSWORD_FIRST}</InlineAlert>;

  const submit = () => {
    if (!ready) return;
    setError(null);
    onSend({ email: value.trim(), password: proof.password, ...(methods.length > 0 ? { code: proof.code } : {}) }, (e) => {
      setError(e);
      if (e) return;
      setValue("");
      proof.reset();
    });
  };
  return (
    <View className="gap-3">
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Field label={label} nativeID={nativeID} hint={hint}>
        <Input
          accessibilityLabelledBy={nativeID}
          accessibilityLabel={label}
          value={value}
          onChangeText={setValue}
          placeholder={placeholder}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          returnKeyType="next"
          editable={!busy}
        />
      </Field>
      {value.trim() !== "" && (
        <IdentityProofFields id={nativeID} proof={proof} disabled={busy} onChange={() => setError(null)} onSubmit={submit} />
      )}
      <View className="flex-row justify-end gap-2">
        {onCancel && (
          <Button size="sm" variant="ghost" disabled={busy} onPress={onCancel}>
            Cancel
          </Button>
        )}
        <Button size="sm" icon={MailCheck} loading={sending} disabled={!ready} onPress={submit}>
          Send link
        </Button>
      </View>
    </View>
  );
}

function ContactEmailCard({
  email,
  verified,
  pending,
  universityEmail,
  canUseUniversity,
  contactIsUniversity,
  onlyUniversityEmail,
  hasPassword,
}: {
  email: string | null;
  verified: boolean;
  pending: string | null;
  universityEmail: string | null;
  canUseUniversity: boolean;
  contactIsUniversity: boolean;
  onlyUniversityEmail: boolean;
  hasPassword: boolean;
}) {
  const { addContact, cancelContact, useUniversity } = useEmailActions();
  const toast = useToast();
  const busy = addContact.isPending || cancelContact.isPending || useUniversity.isPending;
  return (
    <SectionCard icon={Mail} title="Contact email" description="Sign in with it or your username. Password resets and security emails go here.">
      {onlyUniversityEmail && (
        <InlineAlert tone="tint">
          Your university email is your only email, and it may close after you graduate. Add a personal email so you can always get back in.
        </InlineAlert>
      )}
      <AddressRow
        email={email}
        chips={
          email && (
            <>
              {contactIsUniversity && <Chip label="University" />}
              <Chip label={verified ? "Verified" : "Not verified"} tone={verified ? "success" : "warning"} />
            </>
          )
        }
      />
      {canUseUniversity && (
        <View className="gap-2">
          <Text variant="muted">{`Use ${universityEmail} instead.`}</Text>
          <View className="flex-row justify-end">
            <Button
              size="sm"
              variant="outline"
              loading={useUniversity.isPending}
              disabled={busy}
              onPress={() =>
                useUniversity.mutate(undefined, {
                  onSuccess: () => toast("Your university email is your contact email again.", "success"),
                  onError: (e) => toast(errorMessage(e), "danger"),
                })
              }
            >
              Use my university email
            </Button>
          </View>
        </View>
      )}
      {pending && (
        <PendingNotice
          message={`Check ${pending} for a confirmation link. Your current email keeps working until you confirm it there.`}
          busy={busy}
          onCancel={() =>
            cancelContact.mutate(undefined, { onSuccess: (r) => toast(r.message, "success"), onError: (e) => toast(errorMessage(e), "danger") })
          }
        />
      )}
      <LinkForm
        label={pending ? "Use a different personal email" : contactIsUniversity ? "Add a personal email" : "New personal email"}
        nativeID="new-email-label"
        hint="Any address you read. We'll send it a link. Nothing changes until you confirm it there."
        placeholder="you@example.com"
        busy={busy}
        sending={addContact.isPending}
        hasPassword={hasPassword}
        onSend={(input, done) =>
          addContact.mutate(input, {
            onSuccess: (r) => {
              done(null);
              toast(r.message, "success");
            },
            onError: (e) => done(errorMessage(e)),
          })
        }
      />
    </SectionCard>
  );
}

/** The membership address: read-only, and can only move to another university address, proven by a link. */
function UniversityEmailCard({
  email,
  verified,
  pending,
  hasPassword,
}: {
  email: string | null;
  verified: boolean;
  pending: string | null;
  hasPassword: boolean;
}) {
  const { changeUniversity, cancelUniversity } = useEmailActions();
  const { universityEmailDomains: domains } = useAppConfig();
  const toast = useToast();
  const [changing, setChanging] = useState(!email);
  const busy = changeUniversity.isPending || cancelUniversity.isPending;
  return (
    <SectionCard icon={GraduationCap} title="University email" description="Shows your account belongs to the university. It isn't shown to anyone else.">
      <AddressRow
        email={email ?? "No university email yet"}
        chips={email && <Chip label={verified ? "Confirmed" : "Not confirmed"} tone={verified ? "success" : "warning"} />}
      />
      {pending && (
        <PendingNotice
          message={`Check ${pending} for a confirmation link. Your current university email stays until you confirm it there.`}
          busy={busy}
          onCancel={() =>
            cancelUniversity.mutate(undefined, {
              onSuccess: () => toast("Change cancelled.", "success"),
              onError: (e) => toast(errorMessage(e), "danger"),
            })
          }
        />
      )}
      {changing ? (
        <LinkForm
          label={email ? "New university email" : "Your university email"}
          nativeID="new-university-email-label"
          hint={`${universityEmailMessage(domains)} We'll send a link to it.`}
          placeholder={`you@${domains[0] ?? "university.edu"}`}
          busy={busy}
          sending={changeUniversity.isPending}
          hasPassword={hasPassword}
          onCancel={email ? () => setChanging(false) : undefined}
          onSend={(input, done) =>
            changeUniversity.mutate(input, {
              onSuccess: (r) => {
                done(null);
                setChanging(false);
                toast(r.message, "success");
              },
              onError: (e) => done(errorMessage(e)),
            })
          }
        />
      ) : (
        <View className="flex-row justify-end">
          <Button size="sm" variant="outline" onPress={() => setChanging(true)}>
            Change to another university address
          </Button>
        </View>
      )}
    </SectionCard>
  );
}

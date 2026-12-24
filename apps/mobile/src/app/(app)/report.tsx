import { useState } from "react";
import { Pressable, View } from "react-native";
import { Redirect, Stack, router, useLocalSearchParams } from "expo-router";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { ArrowLeft, ChevronRight, CloudOff, Flag, Users } from "lucide-react-native";
import type { ReportOptionsResponse, ReportTargetKind, ReportTargetRef } from "@aresocial/shared/api";
import {
  COMMUNITY_RULE,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_KEYS,
  type CategoryDefinition,
  type ReportCategoryKey,
} from "@aresocial/shared/reports/categories";
import { HIDDEN_MESSAGE_NOTE } from "@aresocial/shared/message-format";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";
import { FormScreen } from "@/components/layout/form-screen";
import { Button, Chip, EmptyState, Field, InlineAlert, Input, Skeleton, Text, useToast } from "@/components/ui";
import { useReportOptions, useSendReport } from "@/hooks/use-reports";
import { cx } from "@/lib/cx";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

const TITLE = { post: "Report post", comment: "Report comment", user: "Report user", message: "Report message" } as const;
const KINDS: readonly string[] = ["post", "comment", "user", "message"];

type Choice = typeof COMMUNITY_RULE | ReportCategoryKey;

/**
 * Report a post, comment or user (#113, #163), like the web's report sheet:
 * what's wrong, then the details. "Breaks c/name rules" goes to that
 * community's moderators; the site-wide categories also reach the AreSocial
 * team. Opened with `?kind=post|comment|user|message&id=…&subject=…`, and
 * `hidden=1` for a message the reporter can't read any more (#461).
 */
export default function ReportScreen() {
  const params = useLocalSearchParams<{ kind?: string; id?: string; subject?: string; hidden?: string }>();
  const { status } = useSession();
  if (status !== "signed-in") return <SignInRequired />;
  if (!params.kind || !KINDS.includes(params.kind) || !params.id) return <Redirect href="/" />;
  const target: ReportTargetRef = { kind: params.kind as ReportTargetKind, id: params.id };
  return <ReportForm target={target} subject={params.subject || `this ${target.kind}`} hidden={params.hidden === "1"} />;
}

function ReportForm({ target, subject, hidden }: { target: ReportTargetRef; subject: string; hidden: boolean }) {
  const options = useReportOptions(target);
  const [choice, setChoice] = useState<Choice | null>(null);

  return (
    <FormScreen>
      <Stack.Screen options={{ title: TITLE[target.kind] }} />
      <Text variant="muted">
        {`What's wrong with ${subject}? Moderators see who sent a report; ${target.kind === "user" ? "the user" : "the author"} never does.`}
      </Text>
      {hidden && <InlineAlert tone="tint">{HIDDEN_MESSAGE_NOTE}</InlineAlert>}
      {options.data ? (
        choice ? (
          <DetailsStep target={target} choice={choice} community={options.data.community} onBack={() => setChoice(null)} />
        ) : (
          <ChoiceStep community={options.data.community} onChoose={setChoice} />
        )
      ) : options.isPending ? (
        <View accessibilityLabel="Loading" className="gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-card" />
          ))}
        </View>
      ) : (
        <EmptyState
          icon={CloudOff}
          tone="danger"
          title={`Can't report ${subject}`}
          description={errorMessage(options.error)}
          action={<Button onPress={() => void options.refetch()}>Try again</Button>}
        />
      )}
    </FormScreen>
  );
}

function OptionRow({ title, description, rule, onPress }: { title: string; description: string; rule?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={onPress}
      className="flex-row items-center gap-3 px-3 py-3 active:bg-surface-2"
    >
      {rule && <Users size={16} color={colors["tint-text"]} />}
      <View className="min-w-0 flex-1">
        <Text variant="label">{title}</Text>
        <Text className="font-body text-xs text-fg-subtle">{description}</Text>
      </View>
      <ChevronRight size={16} color={colors["fg-subtle"]} />
    </Pressable>
  );
}

function ChoiceStep({ community, onChoose }: { community: ReportOptionsResponse["community"]; onChoose: (c: Choice) => void }) {
  return (
    <View className="overflow-hidden rounded-card border border-line bg-surface">
      {community && (
        <OptionRow
          rule
          title={`Breaks c/${community.name} rules`}
          description="Goes to this community's moderators."
          onPress={() => onChoose(COMMUNITY_RULE)}
        />
      )}
      {REPORT_CATEGORY_KEYS.map((key, i) => (
        <View key={key} className={cx((community || i > 0) && "border-t border-line")}>
          <OptionRow title={REPORT_CATEGORIES[key].label} description={REPORT_CATEGORIES[key].description} onPress={() => onChoose(key)} />
        </View>
      ))}
    </View>
  );
}

function DetailsStep({
  target,
  choice,
  community,
  onBack,
}: {
  target: ReportTargetRef;
  choice: Choice;
  community: ReportOptionsResponse["community"];
  onBack: () => void;
}) {
  const [ruleId, setRuleId] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const send = useSendReport(target);
  const toast = useToast();
  const { colors } = useTheme();

  const isRule = choice === COMMUNITY_RULE;
  const definition: CategoryDefinition | null = isRule ? null : REPORT_CATEGORIES[choice];
  const followUp = definition?.followUp;
  const noteRequired = !!definition?.requiresNote;
  const canSubmit = !send.isPending && (isRule ? !!ruleId : !followUp || !!detail) && (!noteRequired || note.trim().length > 0);

  const submit = () => {
    if (!canSubmit) return;
    send.mutate(
      { category: choice, ruleId: isRule ? ruleId : null, detail: isRule ? null : detail, note: note.trim() || null },
      {
        onSuccess: (result) => {
          toast(result.duplicate ? "Already reported" : "Report sent", "success");
          if (router.canGoBack()) router.back();
        },
      }
    );
  };

  return (
    <View className="gap-5">
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          disabled={send.isPending}
          onPress={onBack}
          hitSlop={8}
          className="size-9 items-center justify-center rounded-full active:bg-surface-2"
        >
          <ArrowLeft size={20} color={colors.fg} />
        </Pressable>
        <Text variant="strong" accessibilityRole="header">
          {isRule ? `Breaks c/${community?.name} rules` : definition!.label}
        </Text>
      </View>

      {send.isError && <InlineAlert tone="danger">{errorMessage(send.error)}</InlineAlert>}
      {definition?.notice && <InlineAlert tone="tint">{definition.notice}</InlineAlert>}

      {isRule && community && (
        <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel="Rule">
          <Text variant="label">Which rule does it break?</Text>
          {community.rules.map((rule) => {
            const checked = rule.id === ruleId;
            return (
              <Pressable
                key={rule.id}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                accessibilityLabel={rule.title}
                onPress={() => setRuleId(rule.id)}
                className={cx("rounded-control border px-3 py-2.5", checked ? "border-tint bg-tint-soft" : "border-line bg-surface")}
              >
                <Text variant="label">{rule.title}</Text>
                {rule.description && <Text className="font-body text-xs text-fg-subtle">{rule.description}</Text>}
              </Pressable>
            );
          })}
        </View>
      )}

      {followUp && (
        <View className="gap-2">
          <Text variant="label">{followUp.question}</Text>
          <View className="flex-row flex-wrap gap-2">
            {followUp.options.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={detail === option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: detail === option.value }}
                onPress={() => setDetail(option.value)}
              />
            ))}
          </View>
        </View>
      )}

      <Field
        label={noteRequired ? "What's wrong?" : "Anything to add? (optional)"}
        hint={`${note.length} / ${REPORT_LIMITS.noteMax}`}
      >
        <Input
          accessibilityLabel={noteRequired ? "What's wrong?" : "Anything to add?"}
          value={note}
          onChangeText={setNote}
          maxLength={REPORT_LIMITS.noteMax}
          placeholder={noteRequired ? "Describe the problem" : "Context that helps the moderators decide"}
          multiline
          textAlignVertical="top"
          className="h-28 py-3"
          editable={!send.isPending}
        />
      </Field>

      <Button block size="lg" variant="danger" icon={Flag} loading={send.isPending} disabled={!canSubmit} onPress={submit}>
        Send report
      </Button>
    </View>
  );
}

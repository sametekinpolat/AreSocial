import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import type { ModerationReport, PlatformReport } from "@aresocial/shared/api";
import { formatShortDate } from "@aresocial/shared/format";
import { describeDetail, REPORT_CATEGORIES, type ReportCategoryKey } from "@aresocial/shared/reports/categories";
import { Chip, Text } from "@/components/ui";
import { Meta, openPost, person } from "./mod-parts";

/** What a report is about and why, like the web's ReportSummary. */
export function ReportSummary({ report, chips }: { report: ModerationReport | PlatformReport; chips?: ReactNode }) {
  const category = report.category && report.category in REPORT_CATEGORIES ? (report.category as ReportCategoryKey) : null;
  const detail = category ? describeDetail(category, report.categoryDetail) : null;
  const site = "communityDeleted" in report ? report : null;
  const message = site?.message;
  const kind = message ? "Message" : report.comment ? "Comment" : report.post ? "Post" : "User";
  // A deleted community's pages are gone (#399): its links open its mod tools, and the post's text shows here.
  const deletedCommunity = site?.communityDeleted ? site.community?.name : undefined;
  const open = (postId: string, commentId?: string) =>
    deletedCommunity ? router.push({ pathname: "/moderation/[name]", params: { name: deletedCommunity } }) : openPost(postId, commentId);
  const text = [site?.post?.body, site?.post?.linkUrl].filter(Boolean).join("\n\n");
  const reported = report.reportedUser?.username;
  return (
    <View className="gap-1.5">
      <View className="flex-row flex-wrap gap-1.5">
        <Chip tone={kind === "User" ? "warning" : "neutral"} label={kind} />
        {category ? <Chip tone="danger" label={REPORT_CATEGORIES[category].label} /> : report.rule && <Chip tone="danger" label={report.rule.title} />}
        {(report.post?.isDeleted || report.comment?.isDeleted || message?.removedAt) && <Chip tone="neutral" label="Removed" />}
        {message?.deletedAt && !message.removedAt && <Chip tone="neutral" label="Deleted by sender" />}
        {chips}
      </View>
      {detail && <Text className="font-body-medium text-xs text-fg-muted">{detail}</Text>}
      {message ? (
        <Text className="font-body text-sm text-fg">
          {`A direct message from ${person(report.reportedUser)}, sent ${formatShortDate(message.createdAt)}`}
        </Text>
      ) : report.comment ? (
        <>
          <Text className="rounded-control bg-surface-2 px-3 py-2 font-body text-sm text-fg" numberOfLines={6}>
            {report.comment.body}
          </Text>
          <Pressable accessibilityRole="link" onPress={() => open(report.comment!.post.id, report.comment!.id)}>
            <Text className="font-body-semibold text-xs text-tint-text">On “{report.comment.post.title}”</Text>
          </Pressable>
        </>
      ) : report.post ? (
        <>
          <Pressable accessibilityRole="link" onPress={() => open(report.post!.id)}>
            <Text className="font-body-semibold text-[15px] text-fg">{report.post.title}</Text>
          </Pressable>
          {text !== "" && <Text className="rounded-control bg-surface-2 px-3 py-2 font-body text-sm text-fg">{text}</Text>}
        </>
      ) : reported ? (
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/u/[username]", params: { username: reported } })}>
          <Text className="font-body-semibold text-[15px] text-fg">{person(report.reportedUser)}</Text>
        </Pressable>
      ) : (
        <Text className="font-body-semibold text-[15px] text-fg">{person(report.reportedUser)}</Text>
      )}
      {report.customReason && <Text className="border-l-2 border-line-strong pl-2 font-body text-sm italic text-fg-muted">{report.customReason}</Text>}
      <Meta>
        {(report.post || report.comment) && `by ${person(report.reportedUser)} · `}
        {report.reporter ? `reported by ${person(report.reporter)}` : "reporter hidden"} · {formatShortDate(report.createdAt)}
      </Meta>
    </View>
  );
}

import type { ReportTargetRef } from "@aresocial/shared/api";
import type { ReportTarget } from "@/lib/services/reports";

/** The API's `{ kind, id }` as the reports service's target. */
export function reportTarget({ kind, id }: ReportTargetRef): ReportTarget {
  switch (kind) {
    case "post":
      return { kind, postId: id };
    case "comment":
      return { kind, commentId: id };
    case "user":
      return { kind, userId: id };
    case "message":
      return { kind, messageId: id };
  }
}

import { router } from "expo-router";
import { Ban, Flag } from "lucide-react-native";
import type { ReportTargetKind } from "@aresocial/shared/api";
import { MenuItem } from "@/components/ui";

/** Opens the report form (#163) for a post, comment, user or message. `hidden`: a message you can't read any more (#461). */
export function openReport(kind: ReportTargetKind, id: string, subject: string, hidden = false) {
  router.push({ pathname: "/report", params: { kind, id, subject, ...(hidden && { hidden: "1" }) } });
}

/**
 * "Report …" and "Block u/…" rows for an options sheet on someone else's
 * post or comment (#163). Both app stores require them for user content.
 * `close` shuts the sheet first, so the alert or the form isn't under it.
 * `onBlock` comes from `useBlockActions` in the component that owns the
 * sheet: the sheet's content unmounts when it closes, before a block ends.
 * No Block row without an author id: an account waiting for deletion (#144)
 * shows as [deleted], and its id isn't sent.
 */
export function SafetyMenuItems({
  kind,
  id,
  author,
  close,
  onBlock,
}: {
  kind: "post" | "comment";
  id: string;
  author: { id: string; handle: string };
  close: () => void;
  /** Asks, then blocks: `useBlockActions().confirmBlock` bound to the author. */
  onBlock: () => void;
}) {
  return (
    <>
      <MenuItem
        icon={Flag}
        label={`Report ${kind}`}
        onPress={() => {
          close();
          openReport(kind, id, `this ${kind}`);
        }}
      />
      {author.id ? (
        <MenuItem
          icon={Ban}
          label={`Block ${author.handle}`}
          danger
          onPress={() => {
            close();
            onBlock();
          }}
        />
      ) : null}
    </>
  );
}

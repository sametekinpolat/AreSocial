import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { View, type ViewProps } from "react-native";

/**
 * Stands in for `react-native-enriched-html`'s native input in Jest: a plain
 * view that records what the toolbar asks of it (`editorApi.calls`). Tests
 * play the field's part: set `editorApi.html` (what `getHTML` returns) and
 * call its `onChangeText` / `onChangeState` props.
 */
const METHODS = [
  "focus", "blur", "setValue", "setSelection", "toggleBold", "toggleItalic", "toggleUnderline", "toggleStrikeThrough",
  "toggleInlineCode", "toggleH1", "toggleH2", "toggleH3", "toggleH4", "toggleH5", "toggleH6", "toggleCodeBlock",
  "toggleBlockQuote", "toggleOrderedList", "toggleUnorderedList", "toggleCheckboxList", "setLink", "removeLink", "setStyle",
];

export const EnrichedTextInput = forwardRef(function EnrichedTextInput(props: ViewProps & { defaultValue?: string }, ref) {
  const calls = useRef<unknown[][]>([]);
  const api = useMemo(() => {
    const o: Record<string, unknown> = { calls: calls.current, html: undefined };
    o.getHTML = async () => (o.html as string | undefined) ?? props.defaultValue;
    for (const m of METHODS) o[m] = (...args: unknown[]) => calls.current.push([m, ...args]);
    return o;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one API per field, like the native one.
  }, []);
  useImperativeHandle(ref, () => api, [api]);
  return <View {...props} {...{ editorApi: api }} />;
});

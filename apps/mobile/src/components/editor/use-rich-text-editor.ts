import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { EnrichedTextInputInstance, OnChangeSelectionEvent, OnChangeStateEvent, OnLinkDetected } from "react-native-enriched-html";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { readEditor, splitForEditor, type EditorPart, type EditorRead } from "@aresocial/shared/rich-text/editor";

/** A part of the body: a native rich-text field, or a table kept as it is. */
export type EditorPiece = { key: string } & EditorPart;

/**
 * The native editor's state (#180). Each text part is a native rich-text
 * input (`react-native-enriched-html`) that styles text itself as you type;
 * this hook only keeps each input's latest HTML, its style state for the
 * toolbar, and which input has the caret. Tables from web posts sit between
 * inputs, shown as they are and saved back in place.
 *
 * Typing stays off the JavaScript thread: a keystroke only marks its field
 * as changed. The HTML is fetched and the post checked (`read`, the counter)
 * once typing pauses, and `flush()` gets the latest before a save.
 */
const READ_DELAY_MS = 300;

export function useRichTextEditor(initial?: RichTextDoc | null) {
  const [generation, setGeneration] = useState(0);
  const [pieces, setPieces] = useState<EditorPiece[]>(() => keyed(splitForEditor(initial), 0));
  // Each field's latest HTML. The fields aren't controlled, so this only feeds the counter and the save.
  const [html, setHtml] = useState<Record<string, string>>({});
  const latest = useRef<Record<string, string>>({});
  const inputs = useRef(new Map<string, RefObject<EnrichedTextInputInstance | null>>());
  const [focused, setFocused] = useState<string | null>(null);
  // Typed since the last read: `read` is a pause behind until the next one.
  const [typing, setTyping] = useState(false);
  const [styles, setStyles] = useState<OnChangeStateEvent | null>(null);
  const selection = useRef<OnChangeSelectionEvent>({ start: 0, end: 0, text: "" });
  const link = useRef<OnLinkDetected | null>(null);
  const dirty = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => clearTimer(timer), []);

  const partsFrom = (byKey: Record<string, string>) =>
    pieces.map((p): EditorPart => (p.kind === "html" ? { kind: "html", html: byKey[p.key] ?? p.html } : p));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `partsFrom` only reads `pieces`.
  const read = useMemo(() => readEditor(partsFrom(html)), [pieces, html]);

  /** Fetches the HTML of every field changed since the last read. */
  async function collect(): Promise<Record<string, string>> {
    clearTimer(timer);
    const keys = [...dirty.current];
    dirty.current.clear();
    const fetched = await Promise.all(keys.map(async (k) => [k, await inputs.current.get(k)?.current?.getHTML()] as const));
    const changed = Object.fromEntries(fetched.filter((e): e is readonly [string, string] => typeof e[1] === "string"));
    setTyping(false);
    if (Object.keys(changed).length) {
      latest.current = { ...latest.current, ...changed };
      setHtml(latest.current);
    }
    return latest.current;
  }

  return {
    generation,
    pieces,
    read,
    /** Something was typed that `read` doesn't include yet (`flush()` gets it). */
    typing,
    focused,
    styles,
    /** Wires one text part's native input to the editor. */
    bind: (key: string) => ({
      ref: refFor(inputs.current, key),
      onChangeText: () => {
        dirty.current.add(key);
        setTyping(true);
        clearTimer(timer);
        timer.current = setTimeout(() => void collect(), READ_DELAY_MS);
      },
      // The field reports its state often; the toolbar re-renders only when it changes.
      onChangeState: (state: OnChangeStateEvent) => setStyles((s) => (sameStyles(s, state) ? s : state)),
      onChangeSelection: (sel: OnChangeSelectionEvent) => {
        selection.current = sel;
        // The link under the caret is reported as the caret enters it.
        if (link.current && (sel.start < link.current.start || sel.end > link.current.end)) link.current = null;
      },
      onLinkDetected: (l: OnLinkDetected) => {
        link.current = l;
      },
      // Kept after blur: the link sheet takes focus, and its result goes back to this input.
      onFocus: () => setFocused(key),
    }),
    /** Puts the caret in the body (the first text part), e.g. after the title. */
    focusBody: () => {
      const first = pieces.find((p) => p.kind === "html");
      if (first) inputs.current.get(first.key)?.current?.focus();
    },
    /** The input with the caret (or the last one that had it), for toolbar commands. */
    input: () => (focused ? inputs.current.get(focused)?.current : null) ?? null,
    selection: () => selection.current,
    link: () => link.current,
    /** The body as it is right now, for a save: reads any field still waiting for a pause. */
    flush: async (): Promise<EditorRead> => readEditor(partsFrom(await collect())),
    /** Replaces the whole body (the test screen's sample and clear buttons). */
    reset: (doc: RichTextDoc | null) => {
      const next = generation + 1;
      latest.current = {};
      setHtml({});
      clearTimer(timer);
      dirty.current.clear();
      inputs.current.clear();
      link.current = null;
      setGeneration(next);
      setPieces(keyed(splitForEditor(doc), next));
      setFocused(null);
      setStyles(null);
      setTyping(false);
    },
  };
}

function clearTimer(timer: { current: ReturnType<typeof setTimeout> | null }) {
  if (timer.current) clearTimeout(timer.current);
  timer.current = null;
}

function sameStyles(a: OnChangeStateEvent | null, b: OnChangeStateEvent): boolean {
  return a !== null && JSON.stringify(a) === JSON.stringify(b);
}

/** One stable ref object per input, so the native field isn't re-attached on every render. */
function refFor(refs: Map<string, RefObject<EnrichedTextInputInstance | null>>, key: string) {
  let ref = refs.get(key);
  if (!ref) {
    ref = { current: null };
    refs.set(key, ref);
  }
  return ref;
}

function keyed(parts: EditorPart[], generation: number): EditorPiece[] {
  return parts.map((p, i) => ({ ...p, key: `${generation}:${i}` }));
}

export type RichTextEditorController = ReturnType<typeof useRichTextEditor>;

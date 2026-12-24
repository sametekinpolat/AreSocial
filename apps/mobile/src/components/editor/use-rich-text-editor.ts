import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { EnrichedTextInputInstance, OnChangeSelectionEvent, OnChangeStateEvent, OnLinkDetected } from "react-native-enriched-html";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { readEditor, splitForEditor, type EditorPart, type EditorRead } from "@aresocial/shared/rich-text/editor";

/** A part of the body: a native rich-text field, or a block kept as it is. */
export type EditorPiece = { key: string } & EditorPart;

/**
 * The native editor's state (#180). Each text part is a native rich-text
 * input (`react-native-enriched-html`) that styles text itself as you type;
 * this hook only keeps each input's latest HTML, its style state for the
 * toolbar, and which input has the caret. Blocks with a table, from web posts,
 * sit between inputs, shown as they are and saved back in place.
 *
 * What the author didn't touch is saved exactly as it was (#434). The field
 * writes some text its own way, so its first HTML is kept to compare with.
 *
 * Typing stays off the JavaScript thread: a keystroke only marks its field
 * as changed. The HTML is fetched and the post checked (`read`, the counter)
 * once typing pauses, and `flush()` gets the latest before a save.
 */
const READ_DELAY_MS = 300;

/** One field's HTML: as it was first reported, before any edit (`opened`), and now. */
type FieldHtml = { opened?: string; html?: string };

export function useRichTextEditor(initial?: RichTextDoc | null) {
  const [generation, setGeneration] = useState(0);
  const [pieces, setPieces] = useState<EditorPiece[]>(() => keyed(splitForEditor(initial), 0));
  // Each field's HTML. The fields aren't controlled, so this only feeds the counter and the save.
  const [fields, setFields] = useState<Record<string, FieldHtml>>({});
  const latest = useRef<Record<string, FieldHtml>>({});
  // Fields that reported a change or got a toolbar command: too late to learn how they open.
  const started = useRef(new Set<string>());
  const inputs = useRef(new Map<string, RefObject<EnrichedTextInputInstance | null>>());
  const [focused, setFocused] = useState<string | null>(null);
  // Typed since the last read: `read` is a pause behind until the next one.
  const [typing, setTyping] = useState(false);
  const [styles, setStyles] = useState<OnChangeStateEvent | null>(null);
  const selection = useRef<OnChangeSelectionEvent>({ start: 0, end: 0, text: "" });
  const link = useRef<OnLinkDetected | null>(null);
  const dirty = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reading = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => () => clearTimer(timer), []);

  const partsFrom = (byKey: Record<string, FieldHtml>) =>
    pieces.map((p): EditorPart => {
      if (p.kind !== "html") return p;
      const { opened, html = opened ?? p.html } = byKey[p.key] ?? {};
      return { kind: "html", html, blocks: p.blocks, opened };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `partsFrom` only reads `pieces`.
  const read = useMemo(() => readEditor(partsFrom(fields)), [pieces, fields]);

  const htmlOf = async (key: string) => inputs.current.get(key)?.current?.getHTML();
  const store = (key: string, field: FieldHtml) => {
    latest.current = { ...latest.current, [key]: { ...latest.current[key], ...field } };
  };

  /** Reads the field once things have been quiet for a moment. */
  function readSoon(key: string) {
    dirty.current.add(key);
    clearTimer(timer);
    timer.current = setTimeout(() => void collect().catch(() => {}), READ_DELAY_MS);
  }

  /** A field reports its text as it loads: its HTML then is how it writes the untouched post. */
  async function learnOpened(key: string) {
    if (started.current.has(key)) return;
    started.current.add(key);
    const opened = await htmlOf(key);
    // Gone when the body was replaced meanwhile.
    if (typeof opened === "string" && started.current.has(key)) store(key, { opened });
  }

  /** Fetches the HTML of every field changed since the last read. */
  function collect(): Promise<Record<string, FieldHtml>> {
    clearTimer(timer);
    // After a read that is still running: its words would be missing here (#428).
    const next = reading.current.catch(() => {}).then(collectNow);
    reading.current = next;
    return next;
  }

  async function collectNow(): Promise<Record<string, FieldHtml>> {
    const keys = [...dirty.current];
    dirty.current.clear();
    let fetched;
    try {
      fetched = await Promise.all(keys.map(async (k) => [k, await htmlOf(k)] as const));
    } catch (error) {
      // Still unread, for the next try.
      keys.forEach((k) => dirty.current.add(k));
      throw error;
    }
    setTyping(false);
    for (const [key, html] of fetched) if (typeof html === "string") store(key, { html });
    if (keys.length) setFields(latest.current);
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
        void learnOpened(key);
        setTyping(true);
        readSoon(key);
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
    /**
     * Runs a toolbar command on the input with the caret (or the last one that
     * had it). A change of formatting alone reports no text change, so the
     * field is read again after it.
     */
    run: (command: (input: EnrichedTextInputInstance) => void) => {
      const input = focused && inputs.current.get(focused)?.current;
      if (!input) return;
      started.current.add(focused);
      command(input);
      readSoon(focused);
    },
    /** Takes the caret out of the body. */
    blur: () => (focused ? inputs.current.get(focused)?.current?.blur() : undefined),
    selection: () => selection.current,
    link: () => link.current,
    /** The body as it is right now, for a save: reads any field still waiting for a pause. */
    flush: async (): Promise<EditorRead> => readEditor(partsFrom(await collect())),
    /** Replaces the whole body (the test screen's sample and clear buttons). */
    reset: (doc: RichTextDoc | null) => {
      const next = generation + 1;
      latest.current = {};
      setFields({});
      started.current.clear();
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

import { createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_UPDATED_MESSAGE, MISSING_SCRIPT_MESSAGE, NETWORK_MESSAGE } from "@aresocial/shared/request-errors";

// The error pages are called as plain functions below, to press their buttons without a browser.
vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), useEffect: () => {} }));
vi.mock("@/app/globals.css", () => ({}));

const { asksForReload, outdatedTabMessage, outdatedTabPage } = await import("@/lib/outdated-tab");
const { InlineAlert } = await import("@/components/ui/inline-alert");
const { RetryAlert } = await import("@/components/ui/retry-alert");
const { Field } = await import("@/components/ui/field");
const { ErrorView } = await import("@/components/error-view");
const { default: GlobalError } = await import("@/app/global-error");

/** A tab opened before a deploy (#460). */

const unknownAction = new UnrecognizedActionError("not found");
const missingScript = Object.assign(new Error("Failed to load chunk"), { name: "ChunkLoadError" });

describe("recognising an outdated tab", () => {
  it("knows an unknown action and a missing script, and nothing else", () => {
    expect(outdatedTabMessage(unknownAction)).toBe(APP_UPDATED_MESSAGE);
    expect(outdatedTabMessage(missingScript)).toBe(MISSING_SCRIPT_MESSAGE);
    for (const other of [new TypeError("Failed to fetch"), new Error("x"), null, undefined, "ChunkLoadError"]) {
      expect(outdatedTabMessage(other)).toBeNull();
      expect(outdatedTabPage(other)).toBeNull();
    }
    expect([APP_UPDATED_MESSAGE, MISSING_SCRIPT_MESSAGE, NETWORK_MESSAGE, null].map(asksForReload)).toEqual([true, true, false, false]);
  });
});

describe("the Reload button in the UI kit", () => {
  const buttons = (html: string) => [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
  const alert = (text: string) => renderToStaticMarkup(createElement(InlineAlert, { tone: "danger" }, text));
  const retry = (text: string) => renderToStaticMarkup(RetryAlert({ onRetry: () => {}, children: text }));
  const field = (error: string) => renderToStaticMarkup(Field({ id: "a", label: "A", error, children: null }));

  it.each([APP_UPDATED_MESSAGE, MISSING_SCRIPT_MESSAGE])("comes with: %s", (text) => {
    for (const html of [alert(text), retry(text), field(text)]) {
      expect(html).toContain(text);
      expect(buttons(html)).toEqual(["Reload"]);
    }
  });

  it("doesn't come with other errors", () => {
    expect(buttons(alert(NETWORK_MESSAGE) + field(NETWORK_MESSAGE))).toEqual([]);
    expect(buttons(retry(NETWORK_MESSAGE))).toEqual(["Try again"]);
  });
});

describe.each([
  ["the error page", ErrorView],
  ["the last-resort error page", GlobalError],
])("%s", (_name, View) => {
  afterEach(() => vi.unstubAllGlobals());

  type Props = { onClick?: () => void; children?: ReactNode; title?: string; description?: string; action?: ReactNode };
  /** All text on the page, and the action of its first button. */
  function open(error: Error) {
    const reload = vi.fn();
    const retry = vi.fn();
    vi.stubGlobal("window", { location: { reload } });
    const text: string[] = [];
    const clicks: (() => void)[] = [];
    const walk = (node: ReactNode): void => {
      if (typeof node === "string") text.push(node);
      if (Array.isArray(node)) node.forEach(walk);
      if (!isValidElement<Props>(node)) return;
      const { onClick, children, title, description, action } = node.props;
      if (onClick) clicks.push(onClick);
      [title, description, action, children].forEach(walk);
    };
    walk(View({ error, retry }));
    clicks[0]();
    return { text: text.join(" "), reload, retry };
  }

  it("says that AreSocial was updated, and really reloads", () => {
    const { text, reload, retry } = open(unknownAction);
    expect(text).toContain("AreSocial was updated");
    expect(text).toContain("Reload the page to continue.");
    expect(text).not.toContain("Try again");
    expect(reload).toHaveBeenCalledOnce();
    expect(retry).not.toHaveBeenCalled();
  });

  it("also reloads when a script is missing, with a text that fits a bad connection", () => {
    const { text, reload } = open(missingScript);
    expect(text).toContain(MISSING_SCRIPT_MESSAGE);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("keeps Try again for any other error", () => {
    const { text, reload, retry } = open(new Error("x"));
    expect(text).toContain("Something went wrong");
    expect(text).toContain("Try again");
    expect(text).not.toContain("Reload");
    expect(retry).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
  });
});

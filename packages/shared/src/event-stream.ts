/**
 * Reads a `text/event-stream` body as it arrives (#341): the app gets the
 * live stream as text chunks from a streaming fetch, and chunks can end
 * anywhere, mid-line or mid-event. Push each chunk; `onEvent` gets each
 * complete event's name and data. Comment lines (`: ping`), `id:` and
 * `retry:` are ignored; an event without `data:` isn't sent.
 * https://html.spec.whatwg.org/multipage/server-sent-events.html
 */
export type EventStreamMessage = { event: string; data: string };

export function createEventStreamParser(onEvent: (message: EventStreamMessage) => void) {
  let buffer = "";
  let event = "";
  let data: string[] = [];

  const dispatch = () => {
    if (data.length > 0) onEvent({ event: event || "message", data: data.join("\n") });
    event = "";
    data = [];
  };

  const line = (text: string) => {
    if (text === "") return dispatch();
    if (text.startsWith(":")) return;
    const colon = text.indexOf(":");
    const field = colon === -1 ? text : text.slice(0, colon);
    let value = colon === -1 ? "" : text.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      // Lines end with \n, \r\n or \r. A trailing \r may be the first half of \r\n: wait for the next chunk.
      let start = 0;
      for (let i = 0; i < buffer.length; i += 1) {
        const c = buffer[i];
        if (c !== "\n" && c !== "\r") continue;
        if (c === "\r" && i === buffer.length - 1) break;
        line(buffer.slice(start, i));
        if (c === "\r" && buffer[i + 1] === "\n") i += 1;
        start = i + 1;
      }
      buffer = buffer.slice(start);
    },
    /** Forgets a half-read event, for a new connection. */
    reset() {
      buffer = "";
      event = "";
      data = [];
    },
  };
}

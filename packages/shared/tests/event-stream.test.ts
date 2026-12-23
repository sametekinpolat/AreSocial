import { describe, expect, it } from "vitest";
import { createEventStreamParser, type EventStreamMessage } from "../src/event-stream";

/** The live stream's text/event-stream parser (#341). */
function parse(...chunks: string[]) {
  const events: EventStreamMessage[] = [];
  const parser = createEventStreamParser((e) => events.push(e));
  for (const chunk of chunks) parser.push(chunk);
  return events;
}

describe("createEventStreamParser", () => {
  it("reads named events", () => {
    expect(parse('event: unread\ndata: {"messages":1}\n\nevent: read\ndata: {"c":"x"}\n\n')).toEqual([
      { event: "unread", data: '{"messages":1}' },
      { event: "read", data: '{"c":"x"}' },
    ]);
  });

  it("joins events split across chunks, anywhere", () => {
    const text = 'event: message\ndata: {"a":1}\n\n';
    for (let i = 1; i < text.length; i += 1) {
      expect(parse(text.slice(0, i), text.slice(i))).toEqual([{ event: "message", data: '{"a":1}' }]);
    }
  });

  it("ignores comments, id and retry, and waits for the blank line", () => {
    expect(parse(": ping\n\nid: 4\nretry: 100\nevent: read\ndata: x\n")).toEqual([]);
    expect(parse(": ping\n\nevent: read\ndata: x\n\n")).toEqual([{ event: "read", data: "x" }]);
  });

  it("handles CRLF and CR line ends, also split between chunks", () => {
    expect(parse("event: a\r\ndata: 1\r", "\n\r\n")).toEqual([{ event: "a", data: "1" }]);
    // A final \r may be half of \r\n: the event goes once the next bytes arrive.
    expect(parse("event: b\rdata: 2\r\r")).toEqual([]);
    expect(parse("event: b\rdata: 2\r\r", ": ping\n")).toEqual([{ event: "b", data: "2" }]);
  });

  it("joins multi-line data and defaults the event name", () => {
    expect(parse("data: one\ndata: two\n\n")).toEqual([{ event: "message", data: "one\ntwo" }]);
  });

  it("forgets a half-read event on reset", () => {
    const events: EventStreamMessage[] = [];
    const parser = createEventStreamParser((e) => events.push(e));
    parser.push("event: message\ndata: {\"half\"");
    parser.reset();
    parser.push("event: read\ndata: ok\n\n");
    expect(events).toEqual([{ event: "read", data: "ok" }]);
  });
});

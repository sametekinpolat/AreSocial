import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { nextEmailDay } from "@/lib/email-counter";
import { emailGroup } from "@/lib/email-jobs";
import { EmailNotSentError } from "@/lib/smtp";

/** Which failed sends are tried again, which count towards the limit, and what goes first (#452). */

describe("EmailNotSentError", () => {
  it.each([
    ["nobody listens", { code: "ESOCKET", syscall: "connect" }, { refused: false, refusedForGood: false, mayHaveCounted: false }],
    ["connecting times out", { code: "ETIMEDOUT", command: "CONN" }, { refused: false, refusedForGood: false, mayHaveCounted: false }],
    ["the login is refused", { code: "EAUTH", responseCode: 535 }, { refused: true, refusedForGood: false, mayHaveCounted: false }],
    ["the connection breaks later", { code: "ECONNECTION", command: "CONN" }, { refused: false, refusedForGood: false, mayHaveCounted: true }],
    ["the answer takes too long", { code: "EABORT" }, { refused: false, refusedForGood: false, mayHaveCounted: true }],
    ["a temporary no", { code: "EENVELOPE", responseCode: 451, command: "RCPT TO" }, { refused: true, refusedForGood: false, mayHaveCounted: true }],
    ["the sender is refused", { code: "EENVELOPE", responseCode: 550, command: "MAIL FROM" }, { refused: true, refusedForGood: false, mayHaveCounted: true }],
    ["the address is refused", { code: "EENVELOPE", responseCode: 550, command: "RCPT TO" }, { refused: true, refusedForGood: true, mayHaveCounted: true }],
    ["the message is refused", { code: "EMESSAGE", responseCode: 554, command: "DATA" }, { refused: true, refusedForGood: true, mayHaveCounted: true }],
  ])("%s", (_name, failure, expected) => {
    expect(new EmailNotSentError(failure)).toMatchObject(expected);
  });
});

it("puts links first, then notices, then sign-in alerts", () => {
  const priority = (name: Parameters<typeof emailGroup>[0]) => emailGroup(name).priority;
  expect([priority("password-reset"), priority("sign-up-link")]).toEqual([1, 1]);
  expect([priority("two-factor-reset-requested"), priority("account-deleted")]).toEqual([2, 2]);
  expect(priority("sign-in-alert")).toBe(3);
});

it("starts the next day shortly after midnight UTC, also at the end of a year", () => {
  expect(new Date(nextEmailDay(new Date("2026-12-31T23:59:59Z"))).toISOString()).toBe("2027-01-01T00:05:00.000Z");
  expect(new Date(nextEmailDay(new Date("2026-12-28T00:00:00Z"))).toISOString()).toBe("2026-12-29T00:05:00.000Z");
});

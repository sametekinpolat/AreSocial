import { describe, expect, it } from "vitest";
import { isPathWithin } from "../src/format";

describe("isPathWithin (#485)", () => {
  it.each([
    ["/communities/math", true],
    ["/communities/math/moderation", true],
    ["/communities/math_club", false],
    ["/communities", false],
  ])("%s within /communities/math: %s", (path, expected) => expect(isPathWithin(path, "/communities/math")).toBe(expected));
});

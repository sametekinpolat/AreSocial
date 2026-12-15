import { describe, expect, it } from "vitest";
import { parseEvidenceQuery } from "@/lib/evidence/query";

const ID = "0b9f4c1e-5d2a-4f7b-9c3e-1a2b3c4d5e6f";

describe("parseEvidenceQuery", () => {
  it("reads a file hash, in either case", () => {
    expect(parseEvidenceQuery(`  ${"AB".repeat(32)} `)).toEqual({ kind: "hash", sha256: "ab".repeat(32) });
    expect(parseEvidenceQuery("ab".repeat(31))).toEqual({ kind: "username", username: "ab".repeat(31) });
  });

  it("reads a post link, full or relative, with or without a slug", () => {
    for (const link of [
      `https://aresocial.example/communities/chess/comments/${ID}/my-post`,
      `/communities/chess/comments/${ID.toUpperCase()}`,
      `communities/chess/comments/${ID}?sort=new`,
    ]) {
      expect(parseEvidenceQuery(link), link).toEqual({ kind: "post", postId: ID });
    }
  });

  it("reads a bare id, an email and a username", () => {
    expect(parseEvidenceQuery(ID.toUpperCase())).toEqual({ kind: "id", id: ID });
    expect(parseEvidenceQuery("Ali@Example.com")).toEqual({ kind: "email", email: "Ali@Example.com" });
    for (const name of ["ali_k", "u/ali_k", "/u/ali_k", "@ali_k", "U/ali_k"]) {
      expect(parseEvidenceQuery(name), name).toEqual({ kind: "username", username: "ali_k" });
    }
  });

  it("gives up on empty input and on several words", () => {
    expect(parseEvidenceQuery("   ")).toBeNull();
    expect(parseEvidenceQuery("two words")).toBeNull();
  });
});

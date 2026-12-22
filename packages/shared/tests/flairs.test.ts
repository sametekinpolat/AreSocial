import { describe, expect, it } from "vitest";
import {
  CreateFlairBodySchema,
  FLAIR_LIMITS,
  FLAIR_REQUIRED_MESSAGE,
  PostFlairFieldSchema,
  UpdateFlairBodySchema,
  flairProblem,
} from "../src/validations/flair";
import { CreatePostSchema, UpdatePostSchema } from "../src/validations/post";

/** Post flairs (#320): the shared rules the server, the web and the app use. */

const ID = "7f1d2c3a-1b2c-4d5e-8f90-123456789abc";

describe("flair bodies", () => {
  it("trims the name, upper-cases the colour and treats an empty colour as none", () => {
    expect(CreateFlairBodySchema.parse({ name: "  Lost & Found ", colorHex: "#47a0ff" })).toEqual({ name: "Lost & Found", colorHex: "#47A0FF" });
    expect(CreateFlairBodySchema.parse({ name: "Event", colorHex: "" })).toEqual({ name: "Event", colorHex: null });
    expect(CreateFlairBodySchema.parse({ name: "Event" })).toEqual({ name: "Event", colorHex: null });
  });

  it("refuses empty or over-long names and anything but #RRGGBB", () => {
    for (const body of [{ name: " " }, { name: "x".repeat(FLAIR_LIMITS.nameMax + 1) }, { name: "Red", colorHex: "red" }, { name: "Red", colorHex: "#f00" }]) {
      expect(CreateFlairBodySchema.safeParse(body).success, JSON.stringify(body)).toBe(false);
    }
  });

  it("needs something to change on edit", () => {
    expect(UpdateFlairBodySchema.safeParse({}).success).toBe(false);
    expect(UpdateFlairBodySchema.parse({ active: false })).toEqual({ active: false });
    expect(UpdateFlairBodySchema.parse({ colorHex: null })).toEqual({ colorHex: null });
  });
});

describe("a post's flair field", () => {
  it("is an id, or none as null or an empty form field", () => {
    expect(PostFlairFieldSchema.parse(ID)).toBe(ID);
    expect(PostFlairFieldSchema.parse("")).toBeNull();
    expect(PostFlairFieldSchema.parse(null)).toBeNull();
    expect(PostFlairFieldSchema.parse(undefined)).toBeUndefined();
    expect(PostFlairFieldSchema.safeParse("question").success).toBe(false);
  });

  it("defaults to none when creating, and to unchanged when editing", () => {
    const post = { title: "A post", body: "Hi", communityId: "c1" };
    expect(CreatePostSchema.parse(post).flairId).toBeNull();
    expect(CreatePostSchema.parse({ ...post, flairId: ID }).flairId).toBe(ID);
    expect(UpdatePostSchema.parse({ title: "A post", body: "Hi" }).flairId).toBeUndefined();
    expect(UpdatePostSchema.parse({ title: "A post", body: "Hi", flairId: null }).flairId).toBeNull();
  });
});

describe("flairProblem", () => {
  const flairs = [{ id: ID, name: "Question", colorHex: null }];

  it("asks for a flair only when the community requires one and has some", () => {
    expect(flairProblem(null, null)).toBeNull();
    expect(flairProblem({ flairs, required: false }, null)).toBeNull();
    expect(flairProblem({ flairs: [], required: true }, null)).toBeNull();
    expect(flairProblem({ flairs, required: true }, null)).toBe(FLAIR_REQUIRED_MESSAGE);
    expect(flairProblem({ flairs, required: true }, "another-flair")).toBe(FLAIR_REQUIRED_MESSAGE);
    expect(flairProblem({ flairs, required: true }, ID)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  AUTH_LIMITS,
  LoginSchema,
  OnboardingSchema,
  RegisterSchema,
  SetPasswordSchema,
} from "../src/validations/auth";
import { MUTE_LIMITS } from "../src/moderation";
import { ReportUserActionSchema, RestrictionBodySchema, RuleBodySchema, RuleOrderBodySchema } from "../src/validations/api";
import { AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, RULE_LIMITS } from "../src/validations/community";
import { CreateEventSchema, EVENT_LIMITS } from "../src/validations/events";
import { COMMENT_LIMITS, CommentBodySchema, CreatePostSchema, POST_LIMITS } from "../src/validations/post";
import {
  ChangePasswordSchema,
  EmailChangeSchema,
  PreferencesSchema,
  ProfileSettingsSchema,
  SETTINGS_LIMITS,
} from "../src/validations/settings";

/** First issue as `path: message`, or null when the input is valid. */
function firstIssue(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) return null;
  const issue = result.error.issues[0];
  return `${issue.path.join(".")}: ${issue.message}`;
}

const UUID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const str = (n: number) => "a".repeat(n);
/** `n` characters over several lines, each break sent as `lineBreak`. */
const lines = (n: number, lineBreak: string) => `${"a\n".repeat(5)}${str(n - 10)}`.replaceAll("\n", lineBreak);

describe("auth schemas", () => {
  const register = {
    email: "ada@example.com",
    username: "ada",
    password: str(AUTH_LIMITS.passwordMin),
    confirmPassword: str(AUTH_LIMITS.passwordMin),
    acceptTerms: true,
    acknowledgePrivacy: true,
  };

  it("accepts a valid registration", () => {
    expect(firstIssue(RegisterSchema, register)).toBeNull();
  });

  it("requires both policy agreements, from JSON or a form, and defaults update emails to off (#308)", () => {
    expect(firstIssue(RegisterSchema, { ...register, acceptTerms: false })).toMatch(/^acceptTerms:/);
    expect(firstIssue(RegisterSchema, { ...register, acknowledgePrivacy: undefined })).toMatch(/^acknowledgePrivacy:/);
    expect(firstIssue(RegisterSchema, { ...register, acceptTerms: "yes" })).toMatch(/^acceptTerms:/);
    expect(firstIssue(RegisterSchema, { ...register, acceptTerms: "on", acknowledgePrivacy: "on" })).toBeNull();
    expect(RegisterSchema.parse(register).platformUpdateEmails).toBe(false);
    expect(RegisterSchema.parse({ ...register, platformUpdateEmails: "on" }).platformUpdateEmails).toBe(true);
  });

  it("enforces username and password lengths from AUTH_LIMITS", () => {
    expect(firstIssue(RegisterSchema, { ...register, username: str(AUTH_LIMITS.usernameMin - 1) })).toMatch(/^username:/);
    expect(firstIssue(RegisterSchema, { ...register, username: str(AUTH_LIMITS.usernameMax + 1) })).toMatch(/^username:/);
    const short = str(AUTH_LIMITS.passwordMin - 1);
    expect(firstIssue(RegisterSchema, { ...register, password: short, confirmPassword: short })).toMatch(/^password:/);
    const long = str(AUTH_LIMITS.passwordMax + 1);
    expect(firstIssue(RegisterSchema, { ...register, password: long, confirmPassword: long })).toMatch(/^password:/);
  });

  it("reserves names shaped like the placeholder for accounts without a username", () => {
    expect(firstIssue(RegisterSchema, { ...register, username: "user_3f9a2c" })).toBe("username: That username is reserved");
    expect(firstIssue(RegisterSchema, { ...register, username: "User_3F9A2C" })).toBe("username: That username is reserved");
    expect(firstIssue(RegisterSchema, { ...register, username: "user_3f9a2c1" })).toBeNull();
    expect(firstIssue(RegisterSchema, { ...register, username: "user_ada" })).toBeNull();
  });

  it("trims the username before checking length", () => {
    expect(firstIssue(RegisterSchema, { ...register, username: ` ${str(AUTH_LIMITS.usernameMin - 1)} ` })).toMatch(
      /^username:/
    );
  });

  it("rejects bad emails and mismatched passwords", () => {
    expect(firstIssue(RegisterSchema, { ...register, email: "not-an-email" })).toMatch(/^email:/);
    expect(firstIssue(RegisterSchema, { ...register, confirmPassword: "different1" })).toBe(
      "confirmPassword: Passwords do not match"
    );
  });

  it("requires both login fields", () => {
    expect(firstIssue(LoginSchema, { identifier: "ada", password: "x" })).toBeNull();
    expect(firstIssue(LoginSchema, { identifier: "", password: "x" })).toMatch(/^identifier:/);
    expect(firstIssue(LoginSchema, { identifier: "ada", password: "" })).toMatch(/^password:/);
  });

  it("validates onboarding", () => {
    expect(firstIssue(OnboardingSchema, { email: "ada@example.com", username: "ada" })).toBeNull();
    expect(firstIssue(OnboardingSchema, { email: "ada@example.com", username: "a" })).toMatch(/^username:/);
  });

  it("requires the longer minimum for provisioned passwords", () => {
    const min = AUTH_LIMITS.provisionedPasswordMin;
    expect(firstIssue(SetPasswordSchema, { password: str(min), confirm: str(min) })).toBeNull();
    expect(firstIssue(SetPasswordSchema, { password: str(min - 1), confirm: str(min - 1) })).toMatch(/^password:/);
    expect(firstIssue(SetPasswordSchema, { password: str(min), confirm: str(min + 1) })).toMatch(/^confirm:/);
  });
});

describe("community schemas", () => {
  it("accepts a valid community and defaults isNsfw to false", () => {
    const result = CreateCommunitySchema.parse({ name: "arel_cs" });
    expect(result).toEqual({ name: "arel_cs", isNsfw: false });
  });

  it("reads the checkbox value 'on' as true", () => {
    expect(CreateCommunitySchema.parse({ name: "arel", isNsfw: "on" }).isNsfw).toBe(true);
    expect(CreateCommunitySchema.parse({ name: "arel", isNsfw: "off" }).isNsfw).toBe(false);
  });

  it("enforces name rules from COMMUNITY_LIMITS", () => {
    expect(firstIssue(CreateCommunitySchema, { name: str(COMMUNITY_LIMITS.nameMin - 1) })).toMatch(/^name:/);
    expect(firstIssue(CreateCommunitySchema, { name: str(COMMUNITY_LIMITS.nameMax + 1) })).toMatch(/^name:/);
    expect(firstIssue(CreateCommunitySchema, { name: "has space" })).toMatch(/^name: Only letters/);
    expect(firstIssue(CreateCommunitySchema, { name: "dash-name" })).toMatch(/^name: Only letters/);
    expect(
      firstIssue(CreateCommunitySchema, { name: "arel", description: str(COMMUNITY_LIMITS.descriptionMax + 1) })
    ).toMatch(/^description:/);
  });

  it("validates rules and invites", () => {
    expect(firstIssue(AddRuleSchema, { communityId: UUID, communityName: "arel", title: "Be kind" })).toBeNull();
    expect(firstIssue(AddRuleSchema, { communityId: "nope", communityName: "arel", title: "Be kind" })).toMatch(
      /^communityId:/
    );
    expect(firstIssue(AddRuleSchema, { communityId: UUID, communityName: "arel", title: "  " })).toMatch(/^title:/);
    expect(firstIssue(InviteUserSchema, { communityId: UUID, communityName: "arel", inviteeUsername: "" })).toMatch(
      /^inviteeUsername:/
    );
  });

  it.each([
    ["AddRuleSchema", AddRuleSchema],
    ["RuleBodySchema", RuleBodySchema],
  ])("%s holds rules to RULE_LIMITS", (_, schema) => {
    const rule = { communityId: UUID, communityName: "arel", title: str(RULE_LIMITS.titleMax), description: str(RULE_LIMITS.descriptionMax) };
    expect(firstIssue(schema, rule)).toBeNull();
    expect(firstIssue(schema, { ...rule, title: str(RULE_LIMITS.titleMax + 1) })).toBe("title: Title is too long.");
    expect(firstIssue(schema, { ...rule, description: str(RULE_LIMITS.descriptionMax + 1) })).toBe("description: Description is too long.");
  });

  it("orders up to RULE_LIMITS.orderMax rules", () => {
    const ids = (n: number) => ({ ids: Array(n).fill(UUID) });
    expect(firstIssue(RuleOrderBodySchema, ids(RULE_LIMITS.orderMax))).toBeNull();
    expect(firstIssue(RuleOrderBodySchema, ids(RULE_LIMITS.orderMax + 1))).toMatch(/^ids: Only up to/);
  });
});

describe("moderation schemas", () => {
  it("holds mutes to MUTE_LIMITS, or none until lifted", () => {
    const mute = (days?: unknown) => firstIssue(RestrictionBodySchema, { username: "ada", type: "MUTE", days });
    for (const days of [undefined, MUTE_LIMITS.daysMin, MUTE_LIMITS.daysMax]) expect(mute(days)).toBeNull();
    for (const days of [MUTE_LIMITS.daysMin - 1, MUTE_LIMITS.daysMax + 1, 1.5, "2026-12-30"]) expect(mute(days)).toMatch(/^days:/);
  });

  it("knows only its own report actions", () => {
    expect(ReportUserActionSchema.safeParse("mute_7d").success).toBe(true);
    expect(firstIssue(ReportUserActionSchema, "mute_9d")).toBe(": Pick an action.");
  });
});

describe("line breaks (#416)", () => {
  const start = new Date(Date.now() + 86_400_000).toISOString();
  const end = new Date(Date.now() + 90_000_000).toISOString();
  it.each([
    ["an event", CreateEventSchema, { communityId: UUID, communityName: "arel", title: "Meetup", startTime: start, endTime: end }, EVENT_LIMITS.descriptionMax],
    ["a new rule", AddRuleSchema, { communityId: UUID, communityName: "arel", title: "Be kind" }, RULE_LIMITS.descriptionMax],
    ["an edited rule", RuleBodySchema, { title: "Be kind" }, RULE_LIMITS.descriptionMax],
    ["a community", CreateCommunitySchema, { name: "arel" }, COMMUNITY_LIMITS.descriptionMax],
  ])("count once in the description of %s, however they are sent", (_, schema, rest, max) => {
    for (const lineBreak of ["\n", "\r\n"]) {
      expect(schema.parse({ ...rest, description: lines(max, lineBreak) }).description).toBe(lines(max, "\n"));
      expect(firstIssue(schema, { ...rest, description: lines(max + 1, lineBreak) })).toBe("description: Description is too long.");
    }
  });
});

describe("CreateEventSchema", () => {
  const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
  const event = {
    communityId: UUID,
    communityName: "arel",
    title: "Meetup",
    startTime: hoursFromNow(24),
    endTime: hoursFromNow(26),
  };

  it("accepts a future event", () => {
    expect(firstIssue(CreateEventSchema, event)).toBeNull();
  });

  it("holds events to EVENT_LIMITS", () => {
    const { titleMin, titleMax, descriptionMax } = EVENT_LIMITS;
    for (const title of [str(titleMin), str(titleMax)]) expect(firstIssue(CreateEventSchema, { ...event, title })).toBeNull();
    expect(firstIssue(CreateEventSchema, { ...event, title: str(titleMin - 1) })).toMatch(/^title: Title must be at least/);
    expect(firstIssue(CreateEventSchema, { ...event, title: str(titleMax + 1) })).toBe("title: Title is too long.");
    expect(firstIssue(CreateEventSchema, { ...event, description: str(descriptionMax) })).toBeNull();
    expect(firstIssue(CreateEventSchema, { ...event, description: str(descriptionMax + 1) })).toBe("description: Description is too long.");
  });

  it("rejects past starts, ends before starts and invalid dates", () => {
    expect(firstIssue(CreateEventSchema, { ...event, startTime: hoursFromNow(-1) })).toBe(
      "startTime: Start time must be in the future."
    );
    expect(firstIssue(CreateEventSchema, { ...event, endTime: event.startTime })).toBe(
      "endTime: End time must be after start time."
    );
    expect(firstIssue(CreateEventSchema, { ...event, startTime: "garbage" })).toBe("startTime: Invalid start time.");
    expect(firstIssue(CreateEventSchema, { ...event, endTime: "garbage" })).toBe("endTime: Invalid end time.");
  });
});

describe("post schemas", () => {
  it("defaults the body to an empty string", () => {
    expect(CreatePostSchema.parse({ communityId: UUID, title: "Hello" }).body).toBe("");
  });

  it("enforces POST_LIMITS", () => {
    expect(firstIssue(CreatePostSchema, { communityId: UUID, title: str(POST_LIMITS.titleMin - 1) })).toMatch(/^title:/);
    expect(firstIssue(CreatePostSchema, { communityId: UUID, title: str(POST_LIMITS.titleMax + 1) })).toMatch(/^title:/);
    expect(firstIssue(CreatePostSchema, { communityId: UUID, title: "Hello", body: str(POST_LIMITS.bodyMax + 1) })).toMatch(/^body:/);
    expect(firstIssue(CreatePostSchema, { title: "Hello" })).toMatch(/^communityId: Pick a community/);
  });

  it("enforces COMMENT_LIMITS and rejects blank comments", () => {
    expect(firstIssue(CommentBodySchema, { body: "   " })).toMatch(/^body:/);
    expect(firstIssue(CommentBodySchema, { body: str(COMMENT_LIMITS.bodyMax + 1) })).toMatch(/^body:/);
    expect(CommentBodySchema.parse({ body: "  hi  " }).body).toBe("hi");
  });
});

describe("settings schemas", () => {
  it("turns an empty display name into null", () => {
    expect(ProfileSettingsSchema.parse({ name: "   " }).name).toBeNull();
    expect(ProfileSettingsSchema.parse({ name: " Ada " }).name).toBe("Ada");
    expect(firstIssue(ProfileSettingsSchema, { name: str(SETTINGS_LIMITS.nameMax + 1) })).toMatch(/^name:/);
  });

  it("accepts only known themes", () => {
    expect(firstIssue(PreferencesSchema, { theme: "dark" })).toBeNull();
    expect(firstIssue(PreferencesSchema, { theme: "blue" })).toMatch(/^theme:/);
  });

  it("validates email changes", () => {
    expect(EmailChangeSchema.parse({ email: " ada@example.com " }).email).toBe("ada@example.com");
    expect(firstIssue(EmailChangeSchema, { email: "nope" })).toMatch(/^email:/);
  });

  it("requires a new password that matches and differs from the current one", () => {
    const pw = str(AUTH_LIMITS.passwordMin);
    expect(firstIssue(ChangePasswordSchema, { currentPassword: "old-pass", password: pw, confirm: pw })).toBeNull();
    expect(firstIssue(ChangePasswordSchema, { currentPassword: "", password: pw, confirm: pw })).toMatch(
      /^currentPassword:/
    );
    expect(firstIssue(ChangePasswordSchema, { currentPassword: "old-pass", password: pw, confirm: "x" })).toMatch(
      /^confirm:/
    );
    expect(firstIssue(ChangePasswordSchema, { currentPassword: pw, password: pw, confirm: pw })).toMatch(/^password:/);
  });
});

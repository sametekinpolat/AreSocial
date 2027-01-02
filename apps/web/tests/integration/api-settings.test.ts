import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  DataExportDownloadResponse,
  DataExportResponse,
  MeResponse,
  MessageResponse,
  MySettingsResponse,
  ProfileImagesResponse,
  StaffVerificationRequestResponse,
  StaffVerificationResponse,
} from "@aresocial/shared/api";
import { prisma } from "@/lib/prisma";
import { sendEmailChangeEmail } from "@/lib/mail";
import { createBadge } from "@/lib/services/badges";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { GET as settingsRoute } from "@/app/api/v1/me/settings/route";
import { PUT as imagesRoute } from "@/app/api/v1/me/images/route";
import { DELETE as cancelEmailRoute, POST as emailRoute } from "@/app/api/v1/me/email/route";
import { PUT as preferencesRoute } from "@/app/api/v1/me/preferences/route";
import { GET as exportRoute, POST as requestExportRoute } from "@/app/api/v1/me/data-export/route";
import { GET as downloadRoute } from "@/app/api/v1/me/data-export/download/route";
import {
  DELETE as cancelStaffRoute,
  GET as staffRoute,
  POST as verifyStaffRoute,
} from "@/app/api/v1/me/staff-verification/route";
import { PUT as staffTitleRoute } from "@/app/api/v1/me/staff-verification/title/route";
import { ctx, errorCode, json, makeAppUser, PASSWORD, postJson, putJson, request, tokenFor } from "./api-helpers";
import { expectOk, makeGlobalModerator, makeImageUpload, makeUser } from "./factories";

vi.mock("@/lib/media/storage", () => ({
  presignDownload: vi.fn(async (kind: string, key: string) => `https://s3.test/${kind.toLowerCase()}/${key}`),
  deleteObjects: vi.fn(async () => {}),
  readObject: vi.fn(async () => null),
  putPrivateFile: vi.fn(async () => {}),
}));

const enqueueDataExport = vi.hoisted(() => vi.fn(async (exportId: string) => void exportId));
vi.mock("@/lib/media/queue", () => ({
  enqueueDataExport,
  enqueueProcessMedia: vi.fn(async () => {}),
  enqueueRelocateMedia: vi.fn(async () => {}),
  enqueueLinkPreview: vi.fn(async () => {}),
}));

const DELETE = { method: "DELETE" };

async function signedIn() {
  const user = await makeAppUser();
  return { user, token: await tokenFor(user) };
}

describe("GET /api/v1/me/settings (#269)", () => {
  it("returns what the Settings screens show", async () => {
    const { user, token } = await signedIn();
    const settings = await json<MySettingsResponse>(await settingsRoute(request("/api/v1/me/settings", { token }), ctx()), 200);
    expect(settings).toMatchObject({
      username: user.username,
      email: user.email,
      emailVerified: true,
      pendingEmail: null,
      hasPassword: true,
      theme: "system",
      bannerImageUrl: null,
      linkedProviders: [],
    });
    expect(await errorCode(await settingsRoute(request("/api/v1/me/settings"), ctx()), 401)).toBe("UNAUTHORIZED");
  });

  it("names each linked account once, with or without the provider's keys (#165)", async () => {
    const { user, token } = await signedIn();
    await prisma.account.createMany({
      data: [
        ["github", "a"],
        ["github", "b"],
        ["microsoft-entra-id", "c"],
      ].map(([provider, id]) => ({ userId: user.id, type: "oidc", provider, providerAccountId: `${user.id}-${id}` })),
    });
    try {
      for (const key of ["id", ""]) {
        vi.stubEnv("AUTH_GITHUB_ID", key);
        vi.stubEnv("AUTH_GITHUB_SECRET", key);
        const settings = await json<MySettingsResponse>(await settingsRoute(request("/api/v1/me/settings", { token }), ctx()), 200);
        expect(settings.linkedProviders).toEqual([
          { id: "github", label: "GitHub" },
          { id: "microsoft-entra-id", label: "Microsoft" },
        ]);
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("PUT /api/v1/me/preferences (#269)", () => {
  it("saves the theme, which /me then reports", async () => {
    const { token } = await signedIn();
    const me = () => meRoute(request("/api/v1/me", { token }), ctx());
    expect((await json<MeResponse>(await me(), 200)).preferences).toEqual({ theme: "system" });

    await json<MessageResponse>(await preferencesRoute(putJson("/api/v1/me/preferences", { theme: "dark" }, { token }), ctx()), 200);
    expect((await json<MeResponse>(await me(), 200)).preferences).toEqual({ theme: "dark" });

    expect(await errorCode(await preferencesRoute(putJson("/api/v1/me/preferences", { theme: "neon" }, { token }), ctx()), 400)).toBe(
      "INVALID"
    );
  });
});

describe("PUT /api/v1/me/images (#269)", () => {
  beforeEach(() => {
    Object.assign(process.env, {
      S3_ACCESS_KEY_ID: "test",
      S3_SECRET_ACCESS_KEY: "test",
      S3_UPLOAD_BUCKET: "uploads",
      S3_MEDIA_BUCKET: "media",
      S3_VAULT_BUCKET: "vault",
      MEDIA_PUBLIC_BASE_URL: "https://media.test",
    });
  });

  it("sets the avatar and banner from finished uploads", async () => {
    const { user, token } = await signedIn();
    const avatar = await makeImageUpload(user, { purpose: "AVATAR" });
    const banner = await makeImageUpload(user, { purpose: "BANNER" });
    const result = await json<ProfileImagesResponse>(
      await imagesRoute(putJson("/api/v1/me/images", { avatarId: avatar.id, bannerId: banner.id }, { token }), ctx()),
      200
    );
    expect(result.image).toContain(`/avatars/${avatar.id}/`);
    expect(result.bannerImageUrl).toContain(`/banners/${banner.id}/`);
    expect((await json<MeResponse>(await meRoute(request("/api/v1/me", { token }), ctx()), 200)).user.image).toBe(result.image);
  });

  it("refuses nothing picked, a wrong kind, a processing upload and someone else's", async () => {
    const { user, token } = await signedIn();
    const other = await makeUser();
    const put = (body: object) => imagesRoute(putJson("/api/v1/me/images", body, { token }), ctx());
    const postImage = await makeImageUpload(user);
    const processing = await makeImageUpload(user, { purpose: "AVATAR", status: "PROCESSING" });
    const theirs = await makeImageUpload(other, { purpose: "AVATAR" });

    expect(await errorCode(await put({}), 400)).toBe("INVALID");
    expect(await errorCode(await put({ avatarId: postImage.id }), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await put({ avatarId: processing.id }), 409)).toBe("CONFLICT");
    expect(await errorCode(await put({ avatarId: theirs.id }), 404)).toBe("NOT_FOUND");
  });
});

describe("/api/v1/me/email (#269)", () => {
  it("sends a link, shows the pending address, keeps the session, and cancels", async () => {
    const { token } = await signedIn();
    const sent = await json<MessageResponse>(await emailRoute(postJson("/api/v1/me/email", { email: "new@example.com", password: PASSWORD }, { token }), ctx()), 200);
    expect(sent.message).toContain("new@example.com");
    expect(vi.mocked(sendEmailChangeEmail).mock.lastCall?.[0]).toBe("new@example.com");

    // Still signed in, and the change waits for the link.
    const settings = await json<MySettingsResponse>(await settingsRoute(request("/api/v1/me/settings", { token }), ctx()), 200);
    expect(settings.pendingEmail).toBe("new@example.com");

    await json<MessageResponse>(await cancelEmailRoute(request("/api/v1/me/email", { token }, DELETE), ctx()), 200);
    const after = await json<MySettingsResponse>(await settingsRoute(request("/api/v1/me/settings", { token }), ctx()), 200);
    expect(after.pendingEmail).toBeNull();
  });

  it("refuses a bad address, your own, a taken one, and a second request too soon", async () => {
    const { user, token } = await signedIn();
    const taken = await makeUser();
    const send = (email: string) => emailRoute(postJson("/api/v1/me/email", { email, password: PASSWORD }, { token }), ctx());

    expect(await errorCode(await send("not-an-email"), 400)).toBe("INVALID");
    expect(await errorCode(await send(user.email!), 409)).toBe("CONFLICT");
    expect(await errorCode(await send(taken.email!), 409)).toBe("CONFLICT");
    await json(await send("first@example.com"), 200);
    expect(await errorCode(await send("second@example.com"), 429)).toBe("RATE_LIMITED");
  });
});

describe("/api/v1/me/data-export (#269)", () => {
  beforeEach(() => enqueueDataExport.mockClear());

  it("asks for a copy once per waiting period and reports it", async () => {
    const { token } = await signedIn();
    const state = () => exportRoute(request("/api/v1/me/data-export", { token }), ctx());
    expect(await json<DataExportResponse>(await state(), 200)).toEqual({ latest: null, nextRequestAt: null });

    await json<MessageResponse>(await requestExportRoute(request("/api/v1/me/data-export", { token }, { method: "POST" }), ctx()), 202);
    expect(enqueueDataExport).toHaveBeenCalledTimes(1);
    const after = await json<DataExportResponse>(await state(), 200);
    expect(after.latest).toMatchObject({ status: "PENDING", readyAt: null });
    expect(after.nextRequestAt).not.toBeNull();

    expect(await errorCode(await requestExportRoute(request("/api/v1/me/data-export", { token }, { method: "POST" }), ctx()), 409)).toBe(
      "CONFLICT"
    );
  });

  it("links to a ready copy, and 404s without one", async () => {
    const { user, token } = await signedIn();
    const download = () => downloadRoute(request("/api/v1/me/data-export/download", { token }), ctx());
    expect(await errorCode(await download(), 404)).toBe("NOT_FOUND");

    await prisma.dataExport.create({
      data: {
        userId: user.id,
        status: "READY",
        objectKey: `exports/${user.id}/data.zip`,
        sizeBytes: 2048,
        readyAt: new Date(),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    const { url } = await json<DataExportDownloadResponse>(await download(), 200);
    expect(url).toBe(`https://s3.test/vault/exports/${user.id}/data.zip`);
    const state = await json<DataExportResponse>(await exportRoute(request("/api/v1/me/data-export", { token }), ctx()), 200);
    expect(state.latest).toMatchObject({ status: "READY", sizeBytes: 2048 });

    // Also while the account waits for deletion (#469), unlike asking for a new copy.
    await prisma.user.update({ where: { id: user.id }, data: { deletionScheduledAt: new Date(Date.now() + 86_400_000) } });
    await json<DataExportDownloadResponse>(await download(), 200);
    expect(await errorCode(await exportRoute(request("/api/v1/me/data-export", { token }), ctx()), 403)).toBe("ACCOUNT_DELETION_PENDING");
  });
});

describe("/api/v1/me/staff-verification (#269)", () => {
  beforeEach(() => {
    process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = "uni.edu.tr";
  });
  afterEach(() => {
    delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
  });

  async function titles() {
    const mod = await makeUser();
    await makeGlobalModerator(mod);
    const make = async (name: string) =>
      expectOk(
        await createBadge(mod.id, { name, description: `Staff: ${name}.`, icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" })
      ).badgeId;
    return { lecturer: await make("Lecturer"), professor: await make("Professor") };
  }

  it("emails a link to a staff address, shows it pending, and cancels", async () => {
    const { lecturer } = await titles();
    const { token } = await signedIn();
    const state = () => staffRoute(request("/api/v1/me/staff-verification", { token }), ctx());
    const before = await json<StaffVerificationResponse>(await state(), 200);
    expect(before).toMatchObject({ enabled: true, domains: ["uni.edu.tr"], current: null, pending: null });
    expect(before.titles.map((t) => t.name)).toEqual(expect.arrayContaining(["Lecturer", "Professor"]));

    const sent = await json<StaffVerificationRequestResponse>(
      await verifyStaffRoute(postJson("/api/v1/me/staff-verification", { badgeId: lecturer, email: "ada@uni.edu.tr" }, { token }), ctx()),
      200
    );
    expect(sent.granted).toBe(false);
    expect((await json<StaffVerificationResponse>(await state(), 200)).pending).toMatchObject({ email: "ada@uni.edu.tr", badgeId: lecturer });

    await json(await cancelStaffRoute(request("/api/v1/me/staff-verification", { token }, DELETE), ctx()), 200);
    expect((await json<StaffVerificationResponse>(await state(), 200)).pending).toBeNull();
  });

  it("grants at once for a verified staff account email, then lets the title change", async () => {
    const { lecturer, professor } = await titles();
    const user = await makeAppUser({ email: "grace@uni.edu.tr" });
    const token = await tokenFor(user);
    const granted = await json<StaffVerificationRequestResponse>(
      await verifyStaffRoute(postJson("/api/v1/me/staff-verification", { badgeId: lecturer, email: "grace@uni.edu.tr" }, { token }), ctx()),
      200
    );
    expect(granted.granted).toBe(true);

    await json(await staffTitleRoute(putJson("/api/v1/me/staff-verification/title", { badgeId: professor }, { token }), ctx()), 200);
    const state = await json<StaffVerificationResponse>(await staffRoute(request("/api/v1/me/staff-verification", { token }), ctx()), 200);
    expect(state.current).toMatchObject({ name: "Professor", selfVerified: true });
  });

  it("refuses an address off the staff domains, and everything when it's off", async () => {
    const { lecturer } = await titles();
    const { token } = await signedIn();
    const verify = (email: string) =>
      verifyStaffRoute(postJson("/api/v1/me/staff-verification", { badgeId: lecturer, email }, { token }), ctx());
    expect(await errorCode(await verify("ada@example.com"), 400)).toBe("INVALID");

    delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
    expect(await errorCode(await verify("ada@uni.edu.tr"), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await staffTitleRoute(putJson("/api/v1/me/staff-verification/title", { badgeId: lecturer }, { token }), ctx()), 403)).toBe(
      "FORBIDDEN"
    );
  });
});

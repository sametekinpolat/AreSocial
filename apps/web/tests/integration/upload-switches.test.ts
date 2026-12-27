import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getUploadSwitchDetails, getUploadSwitches, setUploadSwitch } from "@/lib/services/upload-switches";
import { GET as configRoute } from "@/app/api/v1/config/route";
import type { AppConfig } from "@aresocial/shared/university";
import { expectFail, expectOk, makeGlobalModerator, makeUser } from "./factories";
import { ctx, json, request } from "./api-helpers";

async function moderator() {
  const mod = await makeUser();
  await makeGlobalModerator(mod);
  return mod;
}

describe("upload switches (#331)", () => {
  it("starts with photos on and video off", async () => {
    expect(await getUploadSwitches()).toEqual({
      photos: { state: "on", message: null },
      video: { state: "off", message: null },
    });
  });

  it("lets only global moderators change or read them", async () => {
    const user = await makeUser();
    expectFail(await setUploadSwitch(user.id, { kind: "photos", state: "off" }), "FORBIDDEN");
    expectFail(await getUploadSwitchDetails(user.id), "FORBIDDEN");
    expect(await prisma.uploadSwitch.count()).toBe(0);
    expect(await prisma.modLog.count()).toBe(0);
  });

  it("rejects unknown kinds and states", async () => {
    const mod = await moderator();
    expectFail(await setUploadSwitch(mod.id, { kind: "audio", state: "off" }), "INVALID");
    expectFail(await setUploadSwitch(mod.id, { kind: "photos", state: "paused" }), "INVALID");
  });

  it("logs every change with the old and new state, and who made it", async () => {
    const mod = await moderator();
    expectOk(await setUploadSwitch(mod.id, { kind: "photos", state: "maintenance", message: "Back by 18:00." }));
    expectOk(await setUploadSwitch(mod.id, { kind: "photos", state: "on", message: "ignored while on" }));

    const logs = await prisma.modLog.findMany({ where: { action: "UPDATE_UPLOAD_SWITCH" }, orderBy: { createdAt: "asc" } });
    expect(logs.map((l) => ({ moderatorId: l.moderatorId, communityId: l.communityId, details: l.details }))).toEqual([
      { moderatorId: mod.id, communityId: null, details: { kind: "photos", from: "on", to: "maintenance", message: "Back by 18:00." } },
      { moderatorId: mod.id, communityId: null, details: { kind: "photos", from: "maintenance", to: "on", message: null } },
    ]);

    const details = expectOk(await getUploadSwitchDetails(mod.id));
    expect(details.find((d) => d.kind === "photos")).toMatchObject({ state: "on", message: null, updatedBy: { username: mod.username } });
    expect(details.find((d) => d.kind === "video")).toMatchObject({ state: "off", updatedAt: null, updatedBy: null });
  });

  it("can't turn video on until video posts are built (#445)", async () => {
    const mod = await moderator();
    expect(await setUploadSwitch(mod.id, { kind: "video", state: "on" })).toEqual({
      ok: false,
      code: "INVALID",
      error: "Video posts aren't ready yet, so video can't be turned on.",
    });
    expect(await prisma.uploadSwitch.count()).toBe(0);
    expect(await prisma.modLog.count()).toBe(0);

    expectOk(await setUploadSwitch(mod.id, { kind: "video", state: "maintenance" }));
    expectOk(await setUploadSwitch(mod.id, { kind: "video", state: "off" }));
    expect((await getUploadSwitches()).video.state).toBe("off");
    const details = expectOk(await getUploadSwitchDetails(mod.id));
    expect(details.map((d) => [d.kind, d.built])).toEqual([["photos", true], ["video", false]]);
  });

  it("reads a stored On for video as Off everywhere (#445)", async () => {
    const mod = await moderator();
    await prisma.uploadSwitch.create({ data: { kind: "VIDEO", state: "ON", updatedById: mod.id } });
    const off = { state: "off", message: null };
    expect((await getUploadSwitches()).video).toEqual(off);
    expect(expectOk(await getUploadSwitchDetails(mod.id)).find((d) => d.kind === "video")).toMatchObject({
      ...off,
      updatedBy: { username: mod.username },
    });
    const config = await json<AppConfig>(await configRoute(request("/api/v1/config"), ctx()), 200);
    expect(config.uploads.video).toEqual(off);
  });

  it("are served to the app in GET /api/v1/config", async () => {
    const mod = await moderator();
    expectOk(await setUploadSwitch(mod.id, { kind: "video", state: "maintenance", message: "Testing video." }));
    const config = await json<AppConfig>(await configRoute(request("/api/v1/config"), ctx()), 200);
    expect(config.uploads).toEqual({
      photos: { state: "on", message: null },
      video: { state: "maintenance", message: "Testing video." },
    });
    expect(config.universityEmailDomains.length).toBeGreaterThan(0);
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { GET as assetLinksRoute } from "@/app/.well-known/assetlinks.json/route";
import { GET as aasaRoute } from "@/app/.well-known/apple-app-site-association/route";
import { androidAssetLinks, appleAppSiteAssociation, parseFingerprints } from "@/lib/app-links";

const FP = "14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5";

describe("app links (#272)", () => {
  afterEach(() => {
    delete process.env.ANDROID_CERT_SHA256;
    delete process.env.ANDROID_APP_PACKAGE;
    delete process.env.IOS_APP_IDS;
  });

  it("normalises fingerprints and drops anything that isn't one", () => {
    const lower = FP.toLowerCase().replaceAll(":", "");
    expect(parseFingerprints(` ${lower} , nope, ${FP}`)).toEqual([FP, FP]);
    expect(parseFingerprints(undefined)).toEqual([]);
  });

  it("builds assetlinks.json from the environment", () => {
    expect(androidAssetLinks({})).toBeNull();
    expect(androidAssetLinks({ ANDROID_CERT_SHA256: FP, ANDROID_APP_PACKAGE: "com.aresocial.staging" })).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: { namespace: "android_app", package_name: "com.aresocial.staging", sha256_cert_fingerprints: [FP] },
      },
    ]);
    expect(androidAssetLinks({ ANDROID_CERT_SHA256: FP })?.[0].target.package_name).toBe("com.aresocial.app");
  });

  it("builds the apple-app-site-association file", () => {
    expect(appleAppSiteAssociation({})).toBeNull();
    const file = appleAppSiteAssociation({ IOS_APP_IDS: "ABCDE12345.com.aresocial.app" });
    expect(file?.applinks.details[0].appIDs).toEqual(["ABCDE12345.com.aresocial.app"]);
    expect(file?.applinks.details[0].components).toContainEqual({ "/": "/communities/*" });
  });

  it("serves the files only when configured", async () => {
    expect(assetLinksRoute().status).toBe(404);
    expect(aasaRoute().status).toBe(404);
    process.env.ANDROID_CERT_SHA256 = FP;
    process.env.IOS_APP_IDS = "ABCDE12345.com.aresocial.app";
    const android = assetLinksRoute();
    expect(android.status).toBe(200);
    expect(android.headers.get("content-type")).toContain("application/json");
    expect((await android.json())[0].target.sha256_cert_fingerprints).toEqual([FP]);
    expect(aasaRoute().status).toBe(200);
  });
});

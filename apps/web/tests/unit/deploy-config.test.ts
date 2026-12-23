import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkDeployEnv, missingDeployEnv } from "@/lib/deploy-env";
import { isBetaAllowed } from "@/lib/beta-access";
import { buildInfo, buildLabel } from "@/lib/build-info";
import { securityHeaders } from "@/lib/security-headers";

const COMPLETE: Record<string, string> = Object.fromEntries(
  [
    "DATABASE_URL", "REDIS_URL", "AUTH_SECRET", "AUTH_URL", "NEXT_PUBLIC_APP_URL", "MOBILE_JWT_KEYS", "TWO_FACTOR_ENCRYPTION_KEY",
    "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM_EMAIL",
    "S3_ENDPOINT", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY",
    "S3_UPLOAD_BUCKET", "S3_MEDIA_BUCKET", "S3_VAULT_BUCKET", "MEDIA_PUBLIC_BASE_URL", "APP_ORIGIN",
  ].map((name) => [name, "x"])
);

describe("required settings on a deployed server (#249)", () => {
  it("checks nothing without DEPLOY_ENV, so local runs and CI keep their fallbacks", () => {
    expect(() => checkDeployEnv({})).not.toThrow();
  });

  it("passes when everything is set", () => {
    expect(missingDeployEnv(COMPLETE)).toEqual([]);
    expect(() => checkDeployEnv({ ...COMPLETE, DEPLOY_ENV: "staging" })).not.toThrow();
  });

  it("names each missing or blank variable and what it is for", () => {
    const env = { ...COMPLETE, DEPLOY_ENV: "staging", SMTP_PASSWORD: " ", REDIS_URL: undefined };
    expect(() => checkDeployEnv(env)).toThrow(/REDIS_URL \(redis\), SMTP_PASSWORD \(email\)/);
  });

  it("refuses an unknown DEPLOY_ENV", () => {
    expect(() => checkDeployEnv({ ...COMPLETE, DEPLOY_ENV: "prod" })).toThrow(/staging, production/);
  });
});

describe("closed beta sign-up (#249)", () => {
  it("lets everyone in when no list is set", () => {
    expect(isBetaAllowed("anyone@example.com", {})).toBe(true);
    expect(isBetaAllowed("anyone@example.com", { BETA_ALLOWED_EMAILS: " , " })).toBe(true);
  });

  it("matches listed addresses and whole domains, ignoring case and spaces", () => {
    const env = { BETA_ALLOWED_EMAILS: " Ada@Example.com , @Uni.edu.tr" };
    expect(isBetaAllowed("ada@example.com", env)).toBe(true);
    expect(isBetaAllowed("STUDENT@uni.edu.tr", env)).toBe(true);
    expect(isBetaAllowed("bob@example.com", env)).toBe(false);
    expect(isBetaAllowed("x@sub.uni.edu.tr", env)).toBe(false);
    expect(isBetaAllowed("ada@example.com.evil.io", env)).toBe(false);
    expect(isBetaAllowed(null, env)).toBe(false);
  });
});

describe("build info and noindex (#249)", () => {
  it("shows the baked-in build, or dev values locally", () => {
    expect(buildLabel(buildInfo({ APP_VERSION: "0.4.0", APP_BUILD: "812", APP_COMMIT: "abc1234" }))).toBe(
      "0.4.0 (812 · abc1234)"
    );
    expect(buildLabel(buildInfo({}))).toBe("dev (0 · local)");
  });

  it("sends X-Robots-Tag only when SITE_NOINDEX is 1", () => {
    const robots = (env: Record<string, string>) => securityHeaders(env).find((h) => h.key === "X-Robots-Tag");
    expect(robots({ SITE_NOINDEX: "1" })?.value).toBe("noindex, nofollow");
    expect(robots({})).toBeUndefined();
  });
});

describe("the staging .env template", () => {
  const deploy = join(__dirname, "../../../../deploy");
  const template = readFileSync(join(deploy, ".env.staging.example"), "utf8");
  const listed = new Set([...template.matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));

  it("lists every setting the server refuses to start without", () => {
    const missing = missingDeployEnv({}).map((m) => m.split(" ")[0]);
    expect(missing.filter((name) => !listed.has(name))).toEqual([]);
  });

  it("lists every value docker-compose.yml requires from it", () => {
    const compose = readFileSync(join(deploy, "docker-compose.yml"), "utf8");
    const required = [...compose.matchAll(/\$\{([A-Z_]+):\?set in \.env\}/g)].map((m) => m[1]);
    expect(required.length).toBeGreaterThan(0);
    expect([...new Set(required)].filter((name) => !listed.has(name))).toEqual([]);
    expect(listed.has("IMAGE_REPO")).toBe(true);
  });
});

describe("the staging storage service", () => {
  it("serves S3 on every network, so the tunnel reaches it too", () => {
    const compose = readFileSync(join(__dirname, "../../../../deploy/docker-compose.yml"), "utf8");
    const command = compose.match(/exec weed server .*/)?.[0] ?? "";
    expect(command).toContain("-s3.ip.bind=0.0.0.0");
    // -ip.bind would also open the unauthenticated internal ports.
    expect(command).not.toMatch(/ -ip\.bind/);
  });
});
